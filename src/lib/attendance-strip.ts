import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cellTitle, type DayStatus } from '@/lib/attendance-report'
import { loadAttendance, parseReportFilter } from '@/lib/attendance-server'

/** One small square: a day of one person's attendance. */
export interface StripDay {
  date: string
  status: DayStatus
  title: string
}

/** Days shown under each person. */
export const STRIP_DAYS = 7

/**
 * The last seven days of attendance for everyone the signed-in person may
 * see (through RLS: an admin all, a supervisor their team), by person.
 * Never throws: the lists still show without it.
 */
export async function loadWeekStrips(supabase: SupabaseClient): Promise<Record<string, StripDay[]>> {
  try {
    const filter = parseReportFilter({}, STRIP_DAYS)
    const { report } = await loadAttendance(supabase, filter)
    const byKey = new Map(report.records.map((r) => [r.key, r]))
    const out: Record<string, StripDay[]> = {}
    for (const p of report.people) {
      out[p.id] = report.days.map((date) => {
        const r = byKey.get(`${p.id}|${date}`)
        return { date, status: r?.status ?? 'none', title: r ? cellTitle(r, p.name) : date }
      })
    }
    return out
  } catch {
    return {}
  }
}
