/**
 * Checks for "why is my location slow?" (2026-12-01): the checklist the
 * app shows while it waits for the phone's location, the headline it leads
 * with, and reusing a location read moments ago.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-location-diagnosis.ts
 */
import assert from 'node:assert/strict'
import { diagnoseLocation, SLOW_LOCATION_MS, type LocationSigns } from '../src/lib/location-diagnosis'
import { freshFix, type Fix } from '../src/lib/geo'

let passed = 0
function check(condition: boolean, label: string) {
  assert.ok(condition, `FAIL: ${label}`)
  passed += 1
  console.log(`ok: ${label}`)
}

const base: LocationSigns = {
  elapsedMs: SLOW_LOCATION_MS + 1000,
  permission: 'granted',
  probe: null,
  network: 'ok',
  readings: 0,
  bestAccuracyM: null,
  native: null,
  platform: 'android',
}
const byId = (d: ReturnType<typeof diagnoseLocation>, id: string) => d.checks.find((c) => c.id === id)!

const denied = diagnoseLocation({ ...base, permission: 'denied' })
check(byId(denied, 'permission').state === 'problem' && denied.headline.includes('not allowed'), 'permission off: said first')
check(/Permissions, then Location/.test(denied.firstStep + byId(denied, 'permission').fix.join(' ')), 'permission off: Android steps')
check(diagnoseLocation({ ...base, permission: 'denied', platform: 'ios' }).checks[0].fix.some((s) => s.includes('Precise Location')), 'permission off: iPhone steps')
check(diagnoseLocation({ ...base, native: { location: false, batteryUnrestricted: true } }).headline.includes('not allowed'), 'the phone app says location is not allowed: said first')

const off = diagnoseLocation({ ...base, probe: 'off' })
check(byId(off, 'switch').state === 'problem' && off.headline === 'Location is turned off on this phone', 'Location switch off: said first')
check(off.firstStep.startsWith('Swipe down'), 'Location switch off: swipe down and tap Location')
check(byId(off, 'signal').state === 'checking' && byId(off, 'signal').fix.length === 0, 'Location switch off: no separate signal problem until that is fixed')

const offline = diagnoseLocation({ ...base, probe: 'timeout', network: 'offline' })
check(byId(offline, 'network').state === 'problem', 'no internet: a problem')
check(byId(diagnoseLocation({ ...base, network: 'weak' }), 'network').state === 'warning', 'weak internet: a warning')

const noSignal = diagnoseLocation({ ...base, probe: 'timeout' })
check(byId(noSignal, 'signal').state === 'problem' && noSignal.headline.includes('cannot find a signal'), 'no reading after the wait: no signal')
check(byId(noSignal, 'signal').fix.some((s) => s.includes('Google Location Accuracy')), 'no signal on Android: Google Location Accuracy')
check(byId(noSignal, 'signal').fix[0].includes('Go outside'), 'no signal: go outside or by a window first')

const rough = diagnoseLocation({ ...base, probe: 'ok', readings: 2, bestAccuracyM: 640 })
check(byId(rough, 'signal').state === 'problem' && rough.headline.includes('about 640 m'), 'only a rough location: says how rough')
check(byId(rough, 'permission').state === 'ok' && byId(rough, 'switch').state === 'ok', 'readings came in: allowed and on')

const fine = diagnoseLocation({ ...base, probe: 'ok', readings: 1, bestAccuracyM: 20 })
check(fine.checks.every((c) => c.state === 'ok'), 'a good reading: every check ticked')

const early = diagnoseLocation({ ...base, elapsedMs: 2000 })
check(byId(early, 'signal').state === 'checking', 'before the wait is long: still looking, not a problem')

const battery = diagnoseLocation({ ...base, probe: 'ok', readings: 1, bestAccuracyM: 20, native: { location: true, batteryUnrestricted: false } })
check(byId(battery, 'battery').state === 'warning' && battery.headline.includes('Battery saver'), 'battery saver in the app: a warning to turn it off')

const order = diagnoseLocation({ ...base, permission: 'denied', network: 'offline', probe: 'off' })
check(order.headline.includes('not allowed'), 'several problems: the permission is said first')
check(!JSON.stringify(order).match(/track|monitor|watch/i), 'the checklist never mentions how staff are monitored')

// --- Reusing a location read moments ago --------------------------------------
const now = Date.parse('2026-12-01T09:00:00Z')
const fix = (agoMs: number, accuracy = 20): Fix => ({
  lat: 6.6,
  lng: 3.35,
  accuracy_m: accuracy,
  captured_at: new Date(now - agoMs).toISOString(),
  altitude: null,
  altitude_accuracy: null,
  speed: null,
  heading: null,
})
check(freshFix(fix(10_000), 45_000, now) !== null, 'a location from 10 s ago is used again')
check(freshFix(fix(60_000), 45_000, now) === null, 'one from a minute ago is read again')
check(freshFix(fix(5_000, 250), 45_000, now) === null, 'a rough one is never reused')
check(freshFix(null, 45_000, now) === null, 'none: read one')

// --- No endless "Getting your location…", no camera switch -----------------
import('node:fs').then(({ readFileSync }) => {
  const gate = readFileSync('src/components/field/location-gate.tsx', 'utf8')
  check(/status === 'blocked' && reason === 'permission_denied'\) wasBlocked\.current = true/.test(gate),
    'the gate retries by itself only after a refused permission is allowed (no endless search when Location is off or there is no signal)')
  const camera = readFileSync('src/components/field/camera-capture.tsx', 'utf8')
  // 2026-12-02: a switch exists only when the camera is slow, fails or shows black (never in the top bar).
  const switches = camera.match(/<SwitchCamera /g) ?? []
  check(!/setFacing/.test(camera) && switches.length === 2 && /trouble && !error && \(/.test(camera) && /\{trouble && \(\s*<Button onClick=\{\(\) => setSide/.test(camera)
    && /<span className="w-9" aria-hidden \/>/.test(camera),
    'the camera has no switch for staff to use, only the "use the back camera" button when this camera is slow, fails or shows black')
  check(/facing: startFacing = 'user'/.test(camera), 'the camera is the front (selfie) one unless the flow asks for a shelf photo')
  console.log(`\nALL ${passed} LOCATION DIAGNOSIS CHECKS PASSED`)
})
