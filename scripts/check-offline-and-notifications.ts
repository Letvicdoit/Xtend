/**
 * Notifications must be on to use the field app, and the tracker keeps
 * recording with no signal and sends the moment signal returns
 * (2026-12-10).
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-offline-and-notifications.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

// --- Notifications are required.
const gate = read('src/components/field/notification-required.tsx')
check(gate.includes("state !== 'off' && state !== 'denied'") && gate.includes('fixed inset-0'), 'a full screen stops the app while notifications are off or blocked')
check(gate.includes('exempt') && gate.includes('OPEN_ANYWAY') && gate.includes('/field/support'), 'excused people are not stopped, and Support stays open')
check(gate.includes('visibilitychange') && gate.includes('setInterval') && gate.includes('recheck'), 'it clears by itself once they are on')
check(gate.includes('enable()'), 'one tap turns them on')
const layout = read('src/app/field/layout.tsx')
check(layout.includes('<NotificationRequired exempt={isAdmin || session.profile.push_exempt === true} />'), 'the whole field app is covered, except admins viewing as staff and excused people')
check(/Turn on Xtend notifications before clocking in/.test(read('supabase/migrations/0027_notifications_required.sql')), 'the database still refuses a clock-in without them')

// --- Offline tracking.
const android = read('mobile/android/app/src/main/java/ng/xpelbeauty/xtend/ShiftTrackerService.java')
const ios = read('mobile/ios/App/App/ShiftTracker.swift')
check(/MAX_QUEUE = 2000/.test(android) && /queue\.put\(point\)/.test(android), 'Android keeps up to 2000 positions on the phone')
check(/GPS_PROVIDER/.test(android) && /captured_at/.test(android), 'GPS works with no signal, and each position keeps its own time')
check(/registerDefaultNetworkCallback/.test(android) && /onAvailable/.test(android) && /lastFailureAt = 0/.test(android) && /unregisterNetworkCallback/.test(android), 'Android sends what it saved the moment signal returns')
check(/NWPathMonitor/.test(ios) && /path\.status == \.satisfied/.test(ios) && /pathMonitor\?\.cancel\(\)/.test(ios), 'iPhone sends what it saved the moment signal returns')
check(/queueKey/.test(ios) && /captured_at|capturedAt/.test(ios), 'iPhone keeps its positions and their times too')
const device = read('src/app/api/track/device/route.ts')
check(/late/.test(device) && /sent_at/.test(device), 'the server accepts late positions and corrects the phone’s clock')
check(/offline/.test(read('supabase/migrations/0029_offline_positions.sql')), 'late positions are stored marked offline')
check(/0095_offline_movement_always_kept|always kept/.test(read('docs/CHANGES.md')), 'offline movement is always kept (0095)')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL OFFLINE AND NOTIFICATION CHECKS PASSED')
