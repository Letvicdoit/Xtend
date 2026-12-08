import JSZip from 'jszip'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createServerSupabase } from '@/lib/supabase/server'
import { ApiError, apiError, requireApiSession } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { RECORD_EVENT_WORDS, loadPhotoRecord, loadRecordReports, recordFileName, recordRange, reportParts, type RecordPhoto } from '@/lib/photo-record'
import { photoRecordPdf, pdfPhoto } from '@/lib/export/photo-record-pdf'
import { formatLagos } from '@/lib/utils'

export const maxDuration = 60

/** A photo this big is not a selfie: left out rather than filling the server's memory. */
const MAX_PHOTO_BYTES = 2 * 1024 * 1024
/** A person's record for 31 days is far below this; a runaway range is refused. */
const MAX_PHOTOS = 400

const csvCell = (v: string | number | null | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`

/** The pictures, six at a time, read through the caller's own session (storage rules keep a supervisor to their team). */
async function downloadPhotos(supabase: SupabaseClient, photos: RecordPhoto[]): Promise<Map<number, ArrayBuffer>> {
  const files = new Map<number, ArrayBuffer>()
  for (let i = 0; i < photos.length; i += 6) {
    await Promise.all(
      photos.slice(i, i + 6).map(async (p, k) => {
        if (!p.path) return
        try {
          const { data: blob, error } = await supabase.storage.from('selfies').download(p.path)
          if (error || !blob) return
          const data = await blob.arrayBuffer()
          if (data.byteLength <= MAX_PHOTO_BYTES) files.set(i + k, data)
        } catch {
          // One photo that cannot be fetched is listed as not kept; the rest still go.
        }
      }),
    )
  }
  return files
}

/**
 * One person's record for the days asked (31 at most), through the
 * caller's own session (a supervisor gets only their own team). Audited.
 *   ?format=zip (default): the pictures named by day and time, record.csv
 *     (every photo) and reports.csv (their written daily reports);
 *   ?format=pdf: a branded report with the written reports and the pictures.
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireApiSession(['admin', 'supervisor', 'hr'])
    const { id } = await ctx.params
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError('Unknown person', 404)
    const url = new URL(request.url)
    const format = url.searchParams.get('format') === 'pdf' ? 'pdf' : 'zip'
    const range = recordRange(url.searchParams.get('from'), url.searchParams.get('to'))
    const supabase = await createServerSupabase()

    const { data: person } = await supabase.from('profiles').select('full_name, role').eq('id', id).maybeSingle<{ full_name: string; role: string }>()
    if (!person) throw new ApiError('Unknown person', 404)

    const [days, reports] = await Promise.all([loadPhotoRecord(supabase, id, range.from, range.to), loadRecordReports(supabase, id, range.from, range.to)])
    const photos = days.flatMap((d) => d.photos).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    if (photos.length > MAX_PHOTOS) throw new ApiError('That is too many photos at once. Pick fewer days.', 400)
    const files = await downloadPhotos(supabase, photos)
    const safe = person.full_name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'staff'
    const base = `${safe}-${format === 'pdf' ? 'report' : 'photos'}-${range.from}-to-${range.to}`
    const audited = { from: range.from, to: range.to, format, listed: photos.length, photos: files.size, reports: reports.length }

    if (format === 'pdf') {
      const images = new Map<string, Uint8Array>()
      for (const [i, bytes] of files) {
        const jpg = await pdfPhoto(bytes)
        const path = photos[i].path
        if (jpg && path) images.set(path, jpg)
      }
      const body = await photoRecordPdf({ name: person.full_name, role: person.role, from: range.from, to: range.to, days, reports, images })
      await audit(supabase, 'export.photo_record', 'attendance', id, audited)
      return new Response(body as unknown as BodyInit, {
        headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${base}.pdf"`, 'Cache-Control': 'no-store' },
      })
    }

    const zip = new JSZip()
    const lines = [['Date', 'Time', 'What', 'Store', 'Where', 'Status', 'Metres from the store', 'Photo file'].map(csvCell).join(',')]
    photos.forEach((p, i) => {
      const bytes = files.get(i)
      const name = bytes ? recordFileName(p, i) : null
      if (bytes && name) zip.file(`photos/${name}`, bytes)
      lines.push(
        [p.date, formatLagos(p.at, false), RECORD_EVENT_WORDS[p.event], p.store, p.where, p.status, p.distance_m != null ? Math.round(p.distance_m) : '', name ?? 'photo no longer kept']
          .map(csvCell)
          .join(','),
      )
    })
    zip.file('record.csv', `﻿${lines.join('\r\n')}\r\n`)
    const reportLines = [['Date', 'For', 'Report', 'Sales', 'Stock', 'Competitors', 'Issues'].map(csvCell).join(',')]
    for (const r of reports) {
      const parts = new Map(reportParts(r).map((p) => [p.label, p.text]))
      reportLines.push([r.date, r.label, parts.get('Report'), parts.get('Sales'), parts.get('Stock'), parts.get('Competitors'), parts.get('Issues')].map(csvCell).join(','))
    }
    zip.file('reports.csv', `﻿${reportLines.join('\r\n')}\r\n`)

    const body = await zip.generateAsync({ type: 'uint8array', compression: 'STORE' })
    await audit(supabase, 'export.photo_record', 'attendance', id, audited)
    return new Response(body as unknown as BodyInit, {
      headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${base}.zip"`, 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    return apiError(error)
  }
}
