import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { signSelfies } from '@/lib/export/data'
import type { RecordEvent } from '@/lib/photo-range'
import type { AttendanceDetail } from '@/lib/types'
import type { VisitRow } from '@/lib/visit-review'

/** One photo of a person's record, with where and when it was taken. */
export interface RecordPhoto {
  event: RecordEvent
  date: string
  at: string
  store: string | null
  where: string | null
  status: string | null
  distance_m: number | null
  /** Stored paths; null once the photo has been cleaned up (kept 14 days). */
  path: string | null
  thumbPath: string | null
  url: string | null
  thumbUrl: string | null
}

export interface RecordDay {
  date: string
  photos: RecordPhoto[]
}

/**
 * Everything one person photographed between two days: clock-ins and
 * clock-outs, store check-ins and check-outs, by day, with signed links to
 * the pictures. Read through the caller's own session (RLS), so a
 * supervisor gets only their own team's people.
 */
export async function loadPhotoRecord(
  supabase: SupabaseClient,
  userId: string,
  from: string,
  to: string,
): Promise<RecordDay[]> {
  const [clocks, visits] = await Promise.all([
    supabase
      .from('attendance_detail')
      .select('*')
      .eq('user_id', userId)
      .gte('attendance_date', from)
      .lte('attendance_date', to)
      .order('created_at')
      .limit(1000),
    supabase
      .from('store_visit_detail')
      .select('*')
      .eq('user_id', userId)
      .gte('visit_date', from)
      .lte('visit_date', to)
      .order('arrived_at')
      .limit(1000),
  ])
  if (clocks.error) throw new Error(clocks.error.message)

  const photos: RecordPhoto[] = []
  for (const c of (clocks.data ?? []) as AttendanceDetail[]) {
    photos.push({
      event: c.type === 'opening' ? 'clock_in' : 'clock_out',
      date: c.attendance_date,
      at: c.created_at,
      store: c.outlet_name,
      where: c.location_label,
      status: c.status,
      distance_m: c.distance_m,
      path: c.selfie_path,
      thumbPath: c.thumb_path,
      url: null,
      thumbUrl: null,
    })
  }
  for (const v of (visits.data ?? []) as (VisitRow & { visit_date: string })[]) {
    const store = v.store_label ?? v.outlet_name ?? 'A place'
    photos.push({
      event: 'check_in',
      date: v.visit_date,
      at: v.arrived_at,
      store,
      where: v.arrived_label,
      status: v.arrived_status,
      distance_m: v.arrived_distance_m,
      path: v.selfie_path,
      thumbPath: v.thumb_path ?? null,
      url: null,
      thumbUrl: null,
    })
    if (v.departed_at) {
      photos.push({
        event: 'check_out',
        date: v.visit_date,
        at: v.departed_at,
        store,
        where: v.departed_label ?? null,
        status: v.departed_status,
        distance_m: v.departed_distance_m,
        path: v.departed_selfie_path ?? null,
        thumbPath: v.departed_thumb_path ?? null,
        url: null,
        thumbUrl: null,
      })
    }
  }

  const signed = await signSelfies(supabase, photos.flatMap((p) => [p.path, p.thumbPath]))
  for (const p of photos) {
    p.url = p.path ? (signed.get(p.path) ?? null) : null
    p.thumbUrl = p.thumbPath ? (signed.get(p.thumbPath) ?? null) : p.url
  }

  const byDay = new Map<string, RecordPhoto[]>()
  for (const p of photos) (byDay.get(p.date) ?? byDay.set(p.date, []).get(p.date)!).push(p)
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, list]) => ({ date, photos: list.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)) }))
}


/** One small photo for the list: who, which day, what it is, when. */
export interface TeamPhoto {
  userId: string
  name: string
  date: string
  event: RecordEvent
  at: string
  thumbUrl: string | null
}

/**
 * Everyone's photos between two days for the list: clock-ins, clock-outs,
 * store check-ins and check-outs, as small pictures. Through the caller's
 * own session (RLS: a supervisor gets their team).
 */
export async function loadTeamPhotos(supabase: SupabaseClient, from: string, to: string): Promise<TeamPhoto[]> {
  const [clocks, visits] = await Promise.all([
    supabase
      .from('attendance_detail')
      .select('user_id, staff_name, attendance_date, type, created_at, thumb_path, selfie_path')
      .gte('attendance_date', from)
      .lte('attendance_date', to)
      .order('created_at')
      .limit(5000),
    supabase
      .from('store_visit_detail')
      .select('user_id, staff_name, visit_date, arrived_at, departed_at, selfie_path, thumb_path, departed_selfie_path, departed_thumb_path')
      .gte('visit_date', from)
      .lte('visit_date', to)
      .order('arrived_at')
      .limit(5000),
  ])
  if (clocks.error) throw new Error(clocks.error.message)
  const items: (Omit<TeamPhoto, 'thumbUrl'> & { path: string | null })[] = []
  for (const c of (clocks.data ?? []) as Pick<AttendanceDetail, 'user_id' | 'staff_name' | 'attendance_date' | 'type' | 'created_at' | 'thumb_path' | 'selfie_path'>[]) {
    items.push({ userId: c.user_id, name: c.staff_name, date: c.attendance_date, event: c.type === 'opening' ? 'clock_in' : 'clock_out', at: c.created_at, path: c.thumb_path ?? c.selfie_path })
  }
  type V = { user_id: string; staff_name: string; visit_date: string; arrived_at: string; departed_at: string | null; selfie_path: string | null; thumb_path: string | null; departed_selfie_path: string | null; departed_thumb_path: string | null }
  for (const v of (visits.data ?? []) as V[]) {
    items.push({ userId: v.user_id, name: v.staff_name, date: v.visit_date, event: 'check_in', at: v.arrived_at, path: v.thumb_path ?? v.selfie_path })
    if (v.departed_at) {
      items.push({ userId: v.user_id, name: v.staff_name, date: v.visit_date, event: 'check_out', at: v.departed_at, path: v.departed_thumb_path ?? v.departed_selfie_path })
    }
  }
  const signed = await signSelfies(supabase, items.map((i) => i.path))
  return items.map(({ path, ...rest }) => ({ ...rest, thumbUrl: path ? (signed.get(path) ?? null) : null }))
}

/** A day's written report (the whole day, or one store), as the person filed it. */
export interface RecordReport {
  date: string
  label: string
  body: string | null
  sales_summary: string | null
  stock_status: string | null
  competitor_activity: string | null
  issues: string | null
}

/** The person's written reports between two days (marketers; empty for others). Never throws. */
export async function loadRecordReports(supabase: SupabaseClient, userId: string, from: string, to: string): Promise<RecordReport[]> {
  try {
    const { data } = await supabase
      .from('reports')
      .select('*')
      .eq('user_id', userId)
      .gte('report_date', from)
      .lte('report_date', to)
      .order('report_date', { ascending: false })
      .order('created_at')
      .limit(200)
    return ((data ?? []) as { report_date: string; scope?: string | null; store_label?: string | null; body: string | null; sales_summary: string | null; stock_status: string | null; competitor_activity: string | null; issues: string | null }[]).map((r) => ({
      date: r.report_date,
      label: r.scope === 'store' && r.store_label ? r.store_label : 'Whole day',
      body: r.body,
      sales_summary: r.sales_summary,
      stock_status: r.stock_status,
      competitor_activity: r.competitor_activity,
      issues: r.issues,
    }))
  } catch {
    return []
  }
}

/** The labelled parts of a report that were filled in. */
export function reportParts(r: RecordReport): { label: string; text: string }[] {
  return [
    ['Report', r.body],
    ['Sales', r.sales_summary],
    ['Stock', r.stock_status],
    ['Competitors', r.competitor_activity],
    ['Issues', r.issues],
  ]
    .filter((p): p is [string, string] => Boolean(p[1] && p[1].trim()))
    .map(([label, text]) => ({ label, text: text.trim() }))
}

export * from '@/lib/photo-range'
