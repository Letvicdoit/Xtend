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


export * from '@/lib/photo-range'
