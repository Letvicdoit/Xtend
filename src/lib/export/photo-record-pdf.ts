import 'server-only'
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { pdfSafe } from '@/lib/export/marketer-report-pdf'
import { XPEL_LOGO_PNG, XPEL_LOGO_RATIO } from '@/lib/export/brand-logo'
import { RECORD_EVENT_WORDS, reportParts, type RecordDay, type RecordReport } from '@/lib/photo-record'
import { formatLagos, longDate, metres } from '@/lib/utils'

const W = 595
const H = 842
const M = 40
const BRAND = rgb(0.82, 0.32, 0.1)
const TEXT = rgb(0.17, 0.13, 0.11)
const MUTED = rgb(0.49, 0.42, 0.39)
const TRACK = rgb(0.96, 0.89, 0.85)
const COLS = 4
const GAP = 8
const CELL = (W - 2 * M - (COLS - 1) * GAP) / COLS

const PLACE: Record<string, string> = { on_site: 'At the store', off_site: 'Away from the store', flagged: 'Location too rough' }

/**
 * A photo as a small JPEG the PDF can hold. The pictures are stored as
 * WebP (2026-12-06), which a PDF cannot hold, so each is converted here
 * with sharp (shipped with Next). Where sharp is not there, or a picture
 * cannot be read, null: the page shows a grey box and the ZIP still has it.
 */
export async function pdfPhoto(bytes: ArrayBuffer | Uint8Array): Promise<Uint8Array | null> {
  try {
    const { default: sharp } = await import('sharp')
    const out = await sharp(Buffer.from(bytes as ArrayBuffer))
      .rotate()
      .resize(360, 360, { fit: 'cover' })
      .jpeg({ quality: 72 })
      .toBuffer()
    return new Uint8Array(out)
  } catch {
    return null
  }
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = []
  for (const para of pdfSafe(text).split(/\r?\n/)) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(next, size) <= width) line = next
      else {
        if (line) lines.push(line)
        line = word
      }
    }
    lines.push(line)
  }
  return lines
}

export interface PdfRecord {
  name: string
  role: string
  from: string
  to: string
  days: RecordDay[]
  reports: RecordReport[]
  /** The photo's JPEG, by stored path. */
  images: Map<string, Uint8Array>
}

/** One person's record of photos and written reports as a branded A4 PDF. */
export async function photoRecordPdf(rec: PdfRecord): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const logo = await pdf.embedPng(XPEL_LOGO_PNG)
  let page: PDFPage = pdf.addPage([W, H])
  let y = H - M

  const header = () => {
    const lh = 26
    page.drawImage(logo, { x: M, y: H - M - lh + 6, width: lh * XPEL_LOGO_RATIO, height: lh })
    page.drawText('Photo record', { x: W - M - bold.widthOfTextAtSize('Photo record', 11), y: H - M - 8, size: 11, font: bold, color: BRAND })
    page.drawLine({ start: { x: M, y: H - M - lh }, end: { x: W - M, y: H - M - lh }, thickness: 0.8, color: TRACK })
    y = H - M - lh - 18
  }
  const newPage = () => {
    page = pdf.addPage([W, H])
    header()
  }
  const room = (h: number) => {
    if (y - h < M + 14) newPage()
  }
  header()

  page.drawText(pdfSafe(rec.name), { x: M, y, size: 18, font: bold, color: TEXT })
  y -= 18
  page.drawText(pdfSafe(`${rec.role} · ${longDate(rec.from)} to ${longDate(rec.to)}`), { x: M, y, size: 10, font, color: MUTED })
  y -= 14
  const count = rec.days.reduce((n, d) => n + d.photos.length, 0)
  page.drawText(`${count} ${count === 1 ? 'photo' : 'photos'} · ${rec.reports.length} ${rec.reports.length === 1 ? 'written report' : 'written reports'}`, { x: M, y, size: 10, font, color: MUTED })
  y -= 22

  const dates = [...new Set([...rec.days.map((d) => d.date), ...rec.reports.map((r) => r.date)])].sort((a, b) => (a < b ? 1 : -1))
  if (dates.length === 0) {
    page.drawText('Nothing was recorded in these days.', { x: M, y, size: 11, font, color: MUTED })
  }

  for (const date of dates) {
    room(40)
    page.drawText(pdfSafe(longDate(date)), { x: M, y, size: 12, font: bold, color: BRAND })
    y -= 6
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: TRACK })
    y -= 14

    // Written reports of the day.
    for (const r of rec.reports.filter((x) => x.date === date)) {
      room(30)
      page.drawText(pdfSafe(`Daily report · ${r.label}`), { x: M, y, size: 10, font: bold, color: TEXT })
      y -= 13
      for (const part of reportParts(r)) {
        const lines = wrap(`${part.label}: ${part.text}`, font, 9, W - 2 * M)
        for (const line of lines) {
          room(12)
          page.drawText(line, { x: M, y, size: 9, font, color: TEXT })
          y -= 12
        }
      }
      y -= 6
    }

    // The day's photos, four across.
    const photos = rec.days.find((d) => d.date === date)?.photos ?? []
    for (let i = 0; i < photos.length; i += COLS) {
      const row = photos.slice(i, i + COLS)
      room(CELL + 44)
      let x = M
      for (const p of row) {
        const jpg = p.path ? rec.images.get(p.path) : undefined
        if (jpg) {
          try {
            const img = await pdf.embedJpg(jpg)
            page.drawImage(img, { x, y: y - CELL, width: CELL, height: CELL })
          } catch {
            page.drawRectangle({ x, y: y - CELL, width: CELL, height: CELL, color: TRACK })
          }
        } else {
          page.drawRectangle({ x, y: y - CELL, width: CELL, height: CELL, color: TRACK })
          const msg = p.path ? 'Photo not shown' : 'Photo no longer kept'
          page.drawText(msg, { x: x + 6, y: y - CELL / 2, size: 8, font, color: MUTED })
        }
        let cy = y - CELL - 10
        page.drawText(pdfSafe(`${RECORD_EVENT_WORDS[p.event]} ${formatLagos(p.at, false)}`), { x, y: cy, size: 8, font: bold, color: TEXT })
        const extra = [p.store, p.status && PLACE[p.status] ? `${PLACE[p.status]}${p.distance_m != null && p.status !== 'on_site' ? ` (${metres(p.distance_m)})` : ''}` : null].filter(Boolean) as string[]
        for (const line of extra.flatMap((e) => wrap(e, font, 7, CELL)).slice(0, 2)) {
          cy -= 9
          page.drawText(line, { x, y: cy, size: 7, font, color: MUTED })
        }
        x += CELL + GAP
      }
      y -= CELL + 44
    }
    y -= 4
  }

  // Page numbers.
  const pages = pdf.getPages()
  pages.forEach((pg, i) => {
    const t = `${i + 1} / ${pages.length}`
    pg.drawText(t, { x: W - M - font.widthOfTextAtSize(t, 8), y: 20, size: 8, font, color: MUTED })
    pg.drawText('Xtend', { x: M, y: 20, size: 8, font, color: MUTED })
  })
  return pdf.save()
}
