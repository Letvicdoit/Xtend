/**
 * A marketer looking back over the stores they visited: a month ("2026-03")
 * or a whole year ("2026"). Pure, so scripts/check-visit-history.ts can test
 * it and the page, the report and the admin month buttons agree.
 */
import { addDays } from '@/lib/utils'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export interface Period {
  kind: 'month' | 'year'
  /** "2026-03" or "2026". */
  key: string
  from: string
  /** Never later than today. */
  to: string
  label: string
}

export function monthName(m: number) {
  return MONTHS[m - 1] ?? ''
}

/** The last day of a month, "2026-02" to "2026-02-28". */
export function lastDayOf(month: string) {
  const y = Number(month.slice(0, 4))
  const m = Number(month.slice(5, 7))
  return new Date(Date.UTC(y, m, 0, 12)).toISOString().slice(0, 10)
}

/** What was asked for ("2026-03", "2026", or nothing = this month); a future or odd value becomes this month. */
export function parsePeriod(q: string | null | undefined, today: string): Period {
  const thisMonth = today.slice(0, 7)
  const value = (q ?? '').trim()
  if (/^\d{4}$/.test(value) && value >= '2020' && value <= today.slice(0, 4)) {
    return { kind: 'year', key: value, from: `${value}-01-01`, to: value === today.slice(0, 4) ? today : `${value}-12-31`, label: `All of ${value}` }
  }
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value >= '2020-01' && value <= thisMonth ? value : thisMonth
  const end = lastDayOf(month)
  return {
    kind: 'month',
    key: month,
    from: `${month}-01`,
    to: end < today ? end : today,
    label: `${monthName(Number(month.slice(5, 7)))} ${month.slice(0, 4)}`,
  }
}

/** The choices in the picker: this year's months so far, then earlier years' months, and each year as a whole. */
export function periodOptions(today: string, monthsBack = 24): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = []
  let y = Number(today.slice(0, 4))
  let m = Number(today.slice(5, 7))
  for (let i = 0; i < monthsBack; i++) {
    const key = `${y}-${String(m).padStart(2, '0')}`
    out.push({ key, label: `${monthName(m)} ${y}` })
    if (m === 1 && i + 1 < monthsBack) out.push({ key: String(y - 1), label: `All of ${y - 1}` })
    m -= 1
    if (m === 0) {
      m = 12
      y -= 1
    }
  }
  out.unshift({ key: today.slice(0, 4), label: `All of ${today.slice(0, 4)} so far` })
  return out.filter((o) => o.key.length === 7 || o.key >= '2020')
}

/** The month before and after (null after this month, or before 2020). */
export function neighbours(period: Period, today: string): { prev: string | null; next: string | null } {
  if (period.kind === 'year') {
    const y = Number(period.key)
    return { prev: y > 2020 ? String(y - 1) : null, next: y < Number(today.slice(0, 4)) ? String(y + 1) : null }
  }
  const prev = addDays(`${period.key}-01`, -1).slice(0, 7)
  const next = addDays(lastDayOf(period.key), 1).slice(0, 7)
  return { prev: prev >= '2020-01' ? prev : null, next: next <= today.slice(0, 7) ? next : null }
}

export interface MyVisit {
  id: string
  visit_date: string
  store_label: string | null
  outlet_name: string | null
  arrived_at: string
  departed_at: string | null
  minutes: number
}

export interface StoreTotal {
  store: string
  visits: number
  minutes: number
  lastDate: string
}

export const visitStore = (v: Pick<MyVisit, 'store_label' | 'outlet_name'>) => v.store_label ?? v.outlet_name ?? 'Unnamed place'

/** Each store visited with how many times, the time spent there and the last day; the most visited first. */
export function byStore(visits: MyVisit[]): StoreTotal[] {
  const map = new Map<string, StoreTotal>()
  for (const v of visits) {
    const store = visitStore(v)
    const t = map.get(store) ?? { store, visits: 0, minutes: 0, lastDate: v.visit_date }
    t.visits += 1
    t.minutes += v.departed_at ? Math.max(0, v.minutes) : 0
    if (v.visit_date > t.lastDate) t.lastDate = v.visit_date
    map.set(store, t)
  }
  return [...map.values()].sort((a, b) => b.visits - a.visits || a.store.localeCompare(b.store))
}

/** Visits per month ("2026-03" → count) for a year view. */
export function byMonth(visits: MyVisit[]): [string, number][] {
  const map = new Map<string, number>()
  for (const v of visits) map.set(v.visit_date.slice(0, 7), (map.get(v.visit_date.slice(0, 7)) ?? 0) + 1)
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
}
