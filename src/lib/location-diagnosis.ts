/**
 * Why is the location slow? While the app waits for the phone's location
 * (on Home, or with the camera open), it gathers what the phone can tell
 * it and turns that into a short checklist in plain words: what is fine,
 * what is wrong, and exactly what to do. Pure, so
 * scripts/check-location-diagnosis.ts can test it. Staff are told what to
 * fix on their phone, never how they are monitored.
 */
import type { NetworkQuality, GuidePlatform } from '@/lib/field-guide'

/** After this long without a usable location, the checklist shows. */
export const SLOW_LOCATION_MS = 6000

/** The accuracy a clock-in needs (geo.ts ACCURACY_CEILING_M). */
const NEEDED_M = 100

export interface LocationSigns {
  /** How long the app has been waiting. */
  elapsedMs: number
  /** The browser's record of the location permission. */
  permission: 'granted' | 'denied' | 'prompt' | 'unknown'
  /**
   * A quick separate ask for the rough (network) location: 'off' means the
   * phone's Location switch is off; 'timeout' that even that is slow.
   * Null while it has not answered yet.
   */
  probe: 'ok' | 'denied' | 'off' | 'timeout' | 'unsupported' | null
  network: NetworkQuality
  /** Readings that came in so far, and the best accuracy among them. */
  readings: number
  bestAccuracyM: number | null
  /** The phone app's own report, when there is one (null in a browser). */
  native: { location: boolean; batteryUnrestricted: boolean } | null
  platform: GuidePlatform
}

export type CheckState = 'ok' | 'problem' | 'warning' | 'checking'

export interface LocationCheck {
  id: 'permission' | 'switch' | 'network' | 'signal' | 'battery'
  state: CheckState
  /** One line, plain words. */
  label: string
  /** What to do, in order, when it is not ok. */
  fix: string[]
}

export interface LocationDiagnosis {
  /** The most likely reason, said first. */
  headline: string
  /** The single most useful thing to do now. */
  firstStep: string
  checks: LocationCheck[]
}

function permissionFix(platform: GuidePlatform): string[] {
  if (platform === 'ios') {
    return [
      'Open Settings, scroll down and tap Xtend.',
      'Tap Location and choose While Using the App (or Always).',
      'Turn on Precise Location.',
      'Come back to Xtend.',
    ]
  }
  if (platform === 'android') {
    return [
      'Open Settings, then Apps, then Xtend.',
      'Tap Permissions, then Location.',
      'Choose Allow all the time (or Allow only while using the app) and turn on Use precise location.',
      'Come back to Xtend.',
    ]
  }
  return [
    'Tap the lock or the i next to the web address at the top.',
    'Set Location to Allow.',
    'Reload the page.',
  ]
}

function switchFix(platform: GuidePlatform): string[] {
  if (platform === 'ios') {
    return ['Open Settings, then Privacy & Security, then Location Services.', 'Turn Location Services on.', 'Come back to Xtend.']
  }
  return [
    'Swipe down from the top of the screen.',
    'Tap Location (or GPS) so it turns on.',
    'Come back to Xtend.',
  ]
}

function signalFix(platform: GuidePlatform): string[] {
  const steps = ['Go outside, or stand by a door or a window, and keep the phone still for a few seconds.']
  if (platform === 'android') {
    steps.push(
      'Turn on Wi-Fi (you do not need to connect): it helps the phone find where it is.',
      'Open Settings, then Location, then Location services, and turn on Google Location Accuracy.',
    )
  } else if (platform === 'ios') {
    steps.push('Turn on Wi-Fi (you do not need to connect): it helps the phone find where it is.')
  }
  steps.push('Still nothing: turn Location off and on again, or restart the phone.')
  return steps
}

/**
 * The checklist and its headline. The first problem found is the most
 * likely cause, in this order: not allowed, switched off, no internet,
 * no signal, battery saver.
 */
export function diagnoseLocation(s: LocationSigns): LocationDiagnosis {
  const checks: LocationCheck[] = []

  // 1. Allowed for Xtend?
  const denied = s.permission === 'denied' || s.probe === 'denied' || (s.native !== null && !s.native.location)
  checks.push({
    id: 'permission',
    state: denied ? 'problem' : s.permission === 'granted' || s.readings > 0 || s.probe === 'ok' || s.native?.location ? 'ok' : 'checking',
    label: denied ? 'Xtend is not allowed to use your location' : 'Xtend is allowed to use your location',
    fix: denied ? permissionFix(s.platform) : [],
  })

  // 2. The phone's Location switch.
  const off = !denied && s.probe === 'off'
  checks.push({
    id: 'switch',
    state: off ? 'problem' : s.probe === 'ok' || s.readings > 0 ? 'ok' : denied ? 'checking' : s.probe === 'timeout' ? 'ok' : 'checking',
    label: off ? 'Location is turned off on this phone' : 'Location is turned on',
    fix: off ? switchFix(s.platform) : [],
  })

  // 3. Internet: the phone uses it to find its place quickly.
  checks.push({
    id: 'network',
    state: s.network === 'offline' ? 'problem' : s.network === 'weak' ? 'warning' : 'ok',
    label:
      s.network === 'offline'
        ? 'No internet: the phone finds its place slowly without it'
        : s.network === 'weak'
          ? 'Weak internet: finding your place is slower'
          : 'Internet is working',
    fix:
      s.network === 'ok'
        ? []
        : ['Turn on mobile data or Wi-Fi.', 'If you have data, check you still have airtime or a data plan.', 'Move to where the network is stronger.'],
  })

  // 4. Signal: no reading yet, or only a rough one.
  const rough = s.bestAccuracyM !== null && s.bestAccuracyM > NEEDED_M
  const noneYet = s.readings === 0
  const waitedLong = s.elapsedMs >= SLOW_LOCATION_MS
  checks.push({
    id: 'signal',
    state: rough || (noneYet && waitedLong && !denied && !off) ? 'problem' : noneYet ? 'checking' : 'ok',
    label: rough
      ? `Your location is too rough (about ${Math.round(s.bestAccuracyM!)} m); it needs ${NEEDED_M} m or better`
      : noneYet && (denied || off)
        ? 'Your location will be found once that is fixed'
        : noneYet
        ? waitedLong
          ? 'The phone cannot find a signal for your location yet'
          : 'Looking for your location…'
        : 'Your phone has found your location',
    fix: rough || (noneYet && waitedLong && !denied && !off) ? signalFix(s.platform) : [],
  })

  // 5. Battery saver (Android app): it slows or stops the GPS.
  if (s.native && !s.native.batteryUnrestricted) {
    checks.push({
      id: 'battery',
      state: 'warning',
      label: 'Battery saver may be slowing your location',
      fix: ['Swipe down from the top of the screen.', 'Turn off Power saving (or Battery saver).', 'Come back to Xtend.'],
    })
  }

  const first = checks.find((c) => c.state === 'problem') ?? checks.find((c) => c.state === 'warning') ?? null
  return {
    headline: first ? first.label : 'Still finding your location',
    firstStep: first?.fix[0] ?? 'Keep the phone still for a few seconds, near a door or a window.',
    checks,
  }
}
