/**
 * The leave alarm (2026-12-10): a vibrating, ringing reminder to check out
 * of a store, or clock out of the day, when someone moves away. The server
 * says what to watch; the phone's tracker rings when the app is closed and
 * the app itself buzzes, beeps and shows a banner when it is open.
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-leave-alarm.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { LEAVE_ALARM, SHIFT_ALARM, leaveAlarmBody, leftTheStore, openVisitForPhone, shiftAlarmBody, shiftWatchForPhone } from '@/lib/visit-leave'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

const at = (hhmm: string) => Date.parse(`2026-12-01T${hhmm}:00+01:00`)
const clockIn = { id: 'a1', outlet_name: 'Justrite Ogba', outlet_lat: 6.6, outlet_lng: 3.3, outlet_radius_m: 120 }
const base = { clockIn, shiftEnd: '17:00', clockOutFrom: null, date: '2026-12-01' }

check(shiftWatchForPhone({ ...base, now: at('16:00') }) === null, 'before they may clock out, nothing rings')
const due = shiftWatchForPhone({ ...base, now: at('16:50') })
check(due?.kind === 'shift' && due.title === 'Clock out before you go' && due.radius_m === 120 && due.name === 'Justrite Ogba', 'once they may clock out, the store they clocked in at is watched', due)
check(due?.body === shiftAlarmBody('Justrite Ogba') && /have not clocked out/.test(due?.body ?? ''), 'in words about clocking out')
check(shiftWatchForPhone({ ...base, clockOutFrom: '16:00', now: at('16:10') })?.kind === 'shift', 'their own "can clock out from" time is used')
check(shiftWatchForPhone({ ...base, clockOutFrom: '16:00', now: at('15:59') }) === null, 'and not before it')
check(shiftWatchForPhone({ ...base, shiftEnd: null, now: at('23:00') }) === null, 'hours unknown: no alarm')
check(shiftWatchForPhone({ ...base, clockIn: null, now: at('18:00') }) === null, 'no clock-in: no alarm')
check(shiftWatchForPhone({ ...base, clockIn: { ...clockIn, outlet_lat: null }, now: at('18:00') }) === null, 'a clock-in with no store position: no alarm')
check(shiftWatchForPhone({ ...base, clockIn: { ...clockIn, outlet_radius_m: null }, now: at('18:00') })?.radius_m === 150, 'no area given: 150 m')

const visit = openVisitForPhone({
  id: 'v1', outlet_lat: 6.5, outlet_lng: 3.2, outlet_radius_m: 100, arrived_lat: null, arrived_lng: null, arrived_place_name: null, outlets: { name: 'Shoprite' },
})
check(visit?.kind === 'visit' && visit.title === LEAVE_ALARM.title && visit.body === leaveAlarmBody('Shoprite'), 'a store visit rings "Check out before you leave"', visit)
check((SHIFT_ALARM.title as string) !== (LEAVE_ALARM.title as string), 'the two alarms say different things')
check(leftTheStore(300, 100, 10) === true && leftTheStore(110, 100, 10) === false && leftTheStore(300, 100, 150) === null, 'outside means beyond the area plus accuracy; rough readings say nothing')

const sql = read('supabase/migrations/0125_leave_alarm_switch.sql')
check(/leave_alarm_on boolean not null default true/.test(sql) && /function public\.set_leave_alarm_on/.test(sql) && /is_admin\(\)/.test(sql), 'an admin switch, on by default')
check(read('scripts/test-sql.sh').includes('0125_leave_alarm_switch.sql'), 'the migration is in the SQL test run')
const lib = read('src/lib/leave-watch.ts')
check(lib.includes("rpc('leave_alarm_enabled')") && lib.includes('on === false'), 'switched off: nothing to watch')
check(lib.includes("profile?.role !== 'merchandiser'") && lib.includes("'closing'"), 'only merchandisers who have not clocked out get the clock-out alarm')
check(read('src/app/api/track/device/route.ts').includes('loadLeaveWatch(admin, got.user_id)'), 'the phone’s tracker is told what to watch with each report')
const route = read('src/app/api/leave-watch/route.ts')
check(route.includes('FIELD_ROLES') && route.includes('loadLeaveWatch(supabase'), 'the app asks for the same, with the person’s own session')
const ui = read('src/components/field/leave-alarm.tsx')
check(ui.includes('navigator.vibrate') && ui.includes('createOscillator') && ui.includes("role=\"alert\""), 'the app buzzes, beeps and shows a banner')
check(ui.includes('setQuiet') && ui.includes('watchPosition') && ui.includes('clearWatch'), 'it can be quietened, and only watches while there is something to watch')
check(read('src/app/field/layout.tsx').includes('<LeaveAlarm />'), 'it runs on every field screen')
check(read('src/lib/native.ts').includes("'xtend-visit-changed'"), 'a check-in or check-out refreshes it at once')
const android = read('mobile/android/app/src/main/java/ng/xpelbeauty/xtend/ShiftTrackerService.java')
const ios = read('mobile/ios/App/App/ShiftTracker.swift')
check(/visit_title/.test(android) && /visit_body/.test(android) && /visitTitle/.test(ios) && /visitBody/.test(ios), 'both phones use the server’s words for the alarm')
check(/USAGE_ALARM/.test(android) && /enableVibration\(true\)/.test(android) && /FLAG_INSISTENT/.test(android), 'Android rings with the alarm sound and vibrates until acted on')
check(read('src/app/admin/tracking/page.tsx').includes('LeaveAlarmSwitch') && read('src/app/api/admin/leave-alarm/route.ts').includes("requireApiSession(['admin'])"), 'the admin switch is on Movement, admins only')
check(/Clock out before you go/.test(read('src/components/staff-guide.tsx')), 'the staff guide explains the clock-out alarm')
check(!/location|track|monitor/i.test(read('src/components/staff-guide.tsx').match(/Clock out before you go[\s\S]{0,350}/)?.[0] ?? ''), 'and does not say how staff are tracked')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL LEAVE ALARM CHECKS PASSED')
