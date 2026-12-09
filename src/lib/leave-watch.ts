import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { openVisitForPhone, shiftWatchForPhone, type ClockInRow, type OpenVisitRow, type PhoneWatch } from '@/lib/visit-leave'

/**
 * What a person's phone should watch for the leave alarm right now: the
 * store visit they are checked in at, else (once they may clock out) the
 * store they clocked in at, else nothing. Null too while the office has the
 * alarm switched off (0125). Read with the caller's own client: the phone's
 * server route (the service role, with the tracking token) or the person's
 * own session (the app's in-app alarm).
 */
export async function loadLeaveWatch(client: SupabaseClient, userId: string): Promise<PhoneWatch | null> {
  const { data: on } = await client.rpc('leave_alarm_enabled')
  // Before migration 0125 the answer is an error and the alarm stays on.
  if (on === false) return null

  const { data: open } = await client
    .from('store_visits')
    .select('id, outlet_lat, outlet_lng, outlet_radius_m, arrived_lat, arrived_lng, arrived_place_name, outlets(name)')
    .eq('user_id', userId)
    .eq('status', 'open')
    .order('arrived_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const visit = openVisitForPhone(open as OpenVisitRow | null)
  if (visit) return visit

  const { data: date } = await client.rpc('business_date')
  if (typeof date !== 'string') return null
  const [{ data: clockIn }, { data: closing }, { data: profile }] = await Promise.all([
    client
      .from('attendance_detail')
      .select('id, outlet_name, outlet_lat, outlet_lng, outlet_radius_m')
      .eq('user_id', userId)
      .eq('attendance_date', date)
      .eq('type', 'opening')
      .order('created_at')
      .limit(1)
      .maybeSingle<ClockInRow>(),
    client.from('attendance').select('id').eq('user_id', userId).eq('attendance_date', date).eq('type', 'closing').limit(1).maybeSingle(),
    client.from('profiles').select('role, shift_end, clock_out_from').eq('id', userId).maybeSingle<{ role: string; shift_end: string | null; clock_out_from: string | null }>(),
  ])
  // Already clocked out: nothing to remind. Marketers work between stores (the visit alarm
  // above covers them) and may end their day anywhere, so only merchandisers are told to
  // go back to their store to clock out.
  if (closing || profile?.role !== 'merchandiser') return null
  return shiftWatchForPhone({ clockIn: clockIn ?? null, shiftEnd: profile?.shift_end, clockOutFrom: profile?.clock_out_from, date })
}
