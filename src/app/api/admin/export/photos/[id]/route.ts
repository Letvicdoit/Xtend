import JSZip from 'jszip'
import { createServerSupabase } from '@/lib/supabase/server'
import { ApiError, apiError, requireApiSession } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { RECORD_EVENT_WORDS, loadPhotoRecord, recordFileName, recordRange } from '@/lib/photo-record'
import { formatLagos } from '@/lib/utils'

export const maxDuration = 60

/** A photo this big is not a selfie: left out rather than filling the server's memory. */
const MAX_PHOTO_BYTES = 2 * 1024 * 1024
/** A person's record for 31 days is far below this; a runaway range is refused. */
const MAX_PHOTOS = 400

const csvCell = (v: string | number | null | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`

/**
 * One person's record of photos for the days asked (31 at most): a ZIP of
 * the pictures, named by day, time and what it is, with record.csv listing
 * each (when, what, store, where, how far, the file). Through the caller's
 * own session: a supervisor gets only their own team's people. Audited.
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireApiSession(['admin', 'supervisor', 'hr'])
    const { id } = await ctx.params
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError('Unknown person', 404)
    const url = new URL(request.url)
    const range = recordRange(url.searchParams.get('from'), url.searchParams.get('to'))
    const supabase = await createServerSupabase()

    const { data: person } = await supabase.from('profiles').select('full_name').eq('id', id).maybeSingle<{ full_name: string }>()
    if (!person) throw new ApiError('Unknown person', 404)

    const days = await loadPhotoRecord(supabase, id, range.from, range.to)
    const photos = days.flatMap((d) => d.photos).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    if (photos.length > MAX_PHOTOS) throw new ApiError('That is too many photos at once. Pick fewer days.', 400)

    const zip = new JSZip()
    const lines = [['Date', 'Time', 'What', 'Store', 'Where', 'Status', 'Metres from the store', 'Photo file'].map(csvCell).join(',')]
    let included = 0

    // A few at a time: the photos are small, the storage link is fast.
    const files = new Map<number, { name: string; data: ArrayBuffer }>()
    for (let i = 0; i < photos.length; i += 6) {
      await Promise.all(
        photos.slice(i, i + 6).map(async (p, k) => {
          if (!p.path) return
          try {
            // Through the caller's own session: storage rules keep a supervisor to their team.
            const { data: blob, error } = await supabase.storage.from('selfies').download(p.path)
            if (error || !blob) return
            const data = await blob.arrayBuffer()
            if (data.byteLength > MAX_PHOTO_BYTES) return
            files.set(i + k, { name: recordFileName(p, i + k), data })
          } catch {
            // One photo that cannot be fetched is listed as not kept; the rest still go.
          }
        }),
      )
    }
    photos.forEach((p, i) => {
      const file = files.get(i)
      if (file) {
        zip.file(`photos/${file.name}`, file.data)
        included += 1
      }
      lines.push(
        [
          p.date,
          formatLagos(p.at, false),
          RECORD_EVENT_WORDS[p.event],
          p.store,
          p.where,
          p.status,
          p.distance_m != null ? Math.round(p.distance_m) : '',
          file ? file.name : 'photo no longer kept',
        ]
          .map(csvCell)
          .join(','),
      )
    })
    zip.file('record.csv', `﻿${lines.join('\r\n')}\r\n`)

    const body = await zip.generateAsync({ type: 'uint8array', compression: 'STORE' })
    const safe = person.full_name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'staff'
    await audit(supabase, 'export.photo_record', 'attendance', id, {
      from: range.from,
      to: range.to,
      listed: photos.length,
      photos: included,
    })
    return new Response(body as unknown as BodyInit, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${safe}-photos-${range.from}-to-${range.to}.zip"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    return apiError(error)
  }
}
