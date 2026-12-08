/**
 * The days, words and file names for the clock-in photo record (2026-12-10).
 * Pure, so scripts/check-photo-record.ts can test it.
 */
import { addDays, lagosDateString } from '@/lib/utils'

/** Longest range shown or exported at once. */
export const RECORD_MAX_DAYS = 31
/** Days shown when none is asked for. */
export const RECORD_DEFAULT_DAYS = 7
export const RANGE_CHOICES = [1, 3, 7, 14] as const
/** The lengths offered for one person's report: today, a week, two, three or four weeks. */
export const REPORT_RANGES = [1, 7, 14, 21, 28] as const

/** "Today", "1 week", "3 weeks", else "N days". */
export function rangeLabel(days: number): string {
  if (days === 1) return 'Today'
  if (days % 7 === 0) return `${days / 7} ${days === 7 ? 'week' : 'weeks'}`
  return `${days} days`
}

const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** The days asked for (from, to), kept within today and the longest range. */
export function recordRange(from: unknown, to: unknown, days?: unknown): { from: string; to: string } {
  const today = lagosDateString()
  const end = isDate(to) && to <= today ? to : today
  const n = Number(days)
  const fallback = addDays(end, -(Math.min(Math.max(Number.isFinite(n) && n > 0 ? Math.floor(n) : RECORD_DEFAULT_DAYS, 1), RECORD_MAX_DAYS) - 1))
  let start = isDate(from) && from <= end ? from : fallback
  const earliest = addDays(end, -(RECORD_MAX_DAYS - 1))
  if (start < earliest) start = earliest
  return { from: start, to: end }
}

export type RecordEvent = 'clock_in' | 'clock_out' | 'check_in' | 'check_out'

export const RECORD_EVENT_WORDS: Record<RecordEvent, string> = {
  clock_in: 'Clock-in',
  clock_out: 'Clock-out',
  check_in: 'Store check-in',
  check_out: 'Store check-out',
}

export interface NamedPhoto {
  event: RecordEvent
  date: string
  at: string
  path: string | null
}

/** The file name a photo gets in the download: 2026-12-01_0812_clock-in.webp. */
export function recordFileName(p: NamedPhoto, index: number): string {
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hour12: false })
    .format(new Date(p.at))
    .replace(':', '')
  const ext = p.path?.toLowerCase().endsWith('.webp') ? 'webp' : 'jpg'
  return `${p.date}_${time}_${p.event.replace('_', '-')}_${index + 1}.${ext}`
}
