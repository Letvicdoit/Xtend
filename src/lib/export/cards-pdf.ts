import 'server-only'
import type { Sheet } from '@/lib/export/render'
import { exportFileName, download } from '@/lib/export/render'
import { XPEL_LOGO_PNG, XPEL_LOGO_RATIO } from '@/lib/export/brand-logo'
import { pdfSafe } from '@/lib/export/marketer-report-pdf'

/**
 * A sheet as a readable PDF of cards, for reports whose table would need too
 * many columns for a page (the field reports): the people one after another,
 * a card for each row with its labelled answers underneath, empty answers
 * left out. A4 portrait, the Xpel logo on top, page numbers at the foot.
 * Excel, Word and CSV still get the plain table.
 */
export interface CardLayout {
  /** Column whose value starts a new section (the person). */
  groupBy: number
  /** Columns joined with " · " as each card's heading (the day, the store). */
  title: number[]
  /** Columns shown as a smaller grey line under the heading, with their labels. */
  meta: number[]
  /** Columns shown as labelled answers, in order. */
  fields: number[]
}

const EMPTY = new Set(['', '—', '-'])
const isEmpty = (v: string | undefined) => !v || EMPTY.has(v.trim())

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "2026-12-08" -> "Tue 8 Dec 2026"; anything else unchanged. */
export function prettyDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!m) return value
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${m[1]}`
}

export async function cardsPdf(sheet: Sheet & { cards: CardLayout }) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  doc.setTitle(sheet.title)
  doc.setAuthor('Xtend')
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const logo = sheet.logo ? await doc.embedPng(XPEL_LOGO_PNG) : null

  const W = 595
  const H = 842
  const M = 36
  const inner = W - M * 2
  const brand = rgb(0.82, 0.32, 0.1)
  const dark = rgb(0.17, 0.13, 0.11)
  const muted = rgb(0.48, 0.42, 0.39)
  const wash = rgb(0.99, 0.95, 0.93)
  const line = rgb(0.92, 0.86, 0.82)
  const LABEL_W = 78

  type Page = ReturnType<typeof doc.addPage>
  type Font = typeof font
  const wrap = (text: string, width: number, f: Font, size: number) => {
    const out: string[] = []
    for (const para of pdfSafe(text).split('\n')) {
      let cur = ''
      for (const word of para.split(' ')) {
        const next = cur ? `${cur} ${word}` : word
        if (f.widthOfTextAtSize(next, size) <= width) {
          cur = next
          continue
        }
        if (cur) out.push(cur)
        cur = word
        while (f.widthOfTextAtSize(cur, size) > width && cur.length > 1) {
          let cut = cur.length - 1
          while (cut > 1 && f.widthOfTextAtSize(cur.slice(0, cut), size) > width) cut--
          out.push(cur.slice(0, cut))
          cur = cur.slice(cut)
        }
      }
      out.push(cur)
    }
    return out
  }

  const pages: Page[] = [doc.addPage([W, H])]
  let page: Page = pages[0]
  let y = 0
  const newPage = (first: boolean) => {
    if (!first) {
      page = doc.addPage([W, H])
      pages.push(page)
    }
    if (logo) {
      const h = first ? 36 : 22
      page.drawImage(logo, { x: W - M - h * XPEL_LOGO_RATIO, y: H - M - h + 8, width: h * XPEL_LOGO_RATIO, height: h })
    }
    page.drawText(pdfSafe(sheet.title), { x: M, y: H - M - 6, size: first ? 17 : 11, font: bold, color: dark })
    if (first) {
      const sub = wrap(sheet.subtitle, inner - 110, font, 8)
      sub.forEach((l, i) => page.drawText(l, { x: M, y: H - M - 22 - i * 10, size: 8, font, color: muted }))
      y = H - M - 22 - sub.length * 10 - 14
    } else {
      y = H - M - 30
    }
  }
  const room = (need: number) => {
    if (y - need < M + 24) newPage(false)
  }

  newPage(true)

  // The written summary, if the assistant wrote one.
  if (sheet.notes) {
    for (const para of sheet.notes.split('\n')) {
      if (!para.trim()) {
        y -= 5
        continue
      }
      const head = para.startsWith('## ') ? para.slice(3) : null
      if (head) {
        room(30)
        y -= 4
        page.drawText(pdfSafe(head), { x: M, y, size: 11, font: bold, color: brand })
        y -= 16
        continue
      }
      const bullet = para.startsWith('• ')
      const text = bullet ? para.slice(2) : para
      const lines = wrap(text, inner - (bullet ? 12 : 0), font, 9.5)
      lines.forEach((l, i) => {
        room(14)
        if (bullet && i === 0) page.drawText('•', { x: M + 2, y, size: 9.5, font, color: brand })
        page.drawText(l, { x: M + (bullet ? 12 : 0), y, size: 9.5, font, color: dark })
        y -= 13
      })
    }
    y -= 8
  }

  const { groupBy, title, meta, fields } = sheet.cards
  let currentGroup: string | null = null
  let groupCount = new Map<string, number>()
  for (const r of sheet.rows) groupCount.set(r.values[groupBy], (groupCount.get(r.values[groupBy]) ?? 0) + 1)

  for (const row of sheet.rows) {
    const v = row.values
    const group = v[groupBy] ?? ''
    if (group !== currentGroup) {
      currentGroup = group
      room(90)
      y -= 24
      page.drawRectangle({ x: M, y: y - 6, width: inner, height: 22, color: brand })
      page.drawText(pdfSafe(group || 'Unnamed'), { x: M + 8, y: y + 1, size: 11, font: bold, color: rgb(1, 1, 1) })
      const n = groupCount.get(group) ?? 0
      const tag = `${n} report${n === 1 ? '' : 's'}`
      page.drawText(tag, { x: M + inner - 8 - font.widthOfTextAtSize(tag, 9), y: y + 2, size: 9, font, color: rgb(1, 1, 1) })
      y -= 22
    }

    // Build the card's content first so it can be kept in one piece.
    const heading = title
      .map((i) => (isEmpty(v[i]) ? '' : prettyDate(v[i])))
      .filter(Boolean)
      .join('  ·  ')
    const metaLines: { label: string; lines: string[]; bullets: boolean }[] = []
    for (const i of meta) {
      if (isEmpty(v[i])) continue
      const parts = v[i].includes('; ') ? v[i].split('; ') : [v[i]]
      metaLines.push({
        label: sheet.columns[i],
        lines: parts.flatMap((p) => wrap(p, inner - 24 - LABEL_W - 8, font, 8.5)),
        bullets: parts.length > 1,
      })
    }
    const body = fields
      .filter((i) => !isEmpty(v[i]))
      .map((i) => ({ label: sheet.columns[i], lines: wrap(v[i], inner - 24 - LABEL_W - 8, font, 9) }))

    const lineCount = metaLines.reduce((n, m) => n + m.lines.length, 0) + body.reduce((n, b) => n + b.lines.length, 0)
    const height = 32 + lineCount * 11.5 + (metaLines.length + body.length) * 4 + 6
    room(Math.min(height, 260))

    // Card, split over a page only when it is taller than most of one.
    const top = y
    page.drawRectangle({ x: M, y: top - Math.min(height, y - M - 24), width: inner, height: Math.min(height, y - M - 24), color: wash, borderColor: line, borderWidth: 0.6 })
    page.drawRectangle({ x: M, y: top - Math.min(height, y - M - 24), width: 3, height: Math.min(height, y - M - 24), color: brand })
    let cy = top - 16
    page.drawText(pdfSafe(heading || 'Report'), { x: M + 12, y: cy, size: 10.5, font: bold, color: dark })
    cy -= 8
    const draw = (items: { label: string; lines: string[]; bullets?: boolean }[], size: number, gray: boolean) => {
      for (const it of items) {
        cy -= 11.5
        if (cy < M + 26) {
          newPage(false)
          cy = y - 4
        }
        page.drawText(pdfSafe(it.label), { x: M + 12, y: cy, size: 8, font: bold, color: gray ? muted : brand })
        it.lines.forEach((l, k) => {
          if (k > 0) {
            cy -= 11.5
            if (cy < M + 26) {
              newPage(false)
              cy = y - 4
            }
          }
          page.drawText(l, { x: M + 12 + LABEL_W, y: cy, size, font, color: gray ? muted : dark })
        })
        cy -= 4
      }
    }
    draw(metaLines, 8.5, true)
    draw(body, 9, false)
    y = cy - 16
  }

  // Page numbers and the foot line.
  const total = pages.length
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: M - 2 }, end: { x: W - M, y: M - 2 }, thickness: 0.5, color: line })
    p.drawText('Xtend · Xpel Beauty', { x: M, y: M - 14, size: 7.5, font, color: muted })
    const label = `Page ${i + 1} of ${total}`
    p.drawText(label, { x: W - M - font.widthOfTextAtSize(label, 7.5), y: M - 14, size: 7.5, font, color: muted })
  })

  const bytes = await doc.save()
  return download(bytes as unknown as ArrayBuffer, 'application/pdf', exportFileName(sheet.fileBase, 'pdf'))
}
