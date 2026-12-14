/**
 * Deciding what to tell someone about updates. Shared by the server
 * (/api/version) and the browser (UpdateManager); pure, so
 * scripts/check-updates.ts can exercise it.
 *
 * Two kinds of update:
 *   - the site: every phone and browser runs the live site, so a new deploy
 *     only needs the page reloaded. A page knows its own build id
 *     (NEXT_PUBLIC_BUILD_ID) and compares it with the server's;
 *   - the phone app itself (the Android APK or the iPhone app), which needs
 *     installing. Only needed when something native changed, such as the
 *     shift tracker. An admin can set the lowest build still allowed.
 */

export interface ReleaseNote {
  id: string
  title: string
  notes: string
  required: boolean
  created_at: string
}

export interface VersionInfo {
  /** The build the server is running now. */
  build: string
  android: { latest_build: number | null; latest_version: string | null; minimum: number | null; url: string }
  ios: { latest_build: number | null; latest_version?: string | null; minimum: number | null; url: string | null }
  /** The newest "What's new" for this person, if signed in. */
  release: ReleaseNote | null
}

export type UpdateLevel = 'current' | 'available' | 'required'

export interface UpdateState {
  site: UpdateLevel
  app: UpdateLevel
  /** Where to get the new phone app. */
  appUrl: string | null
  /** The newest published app's version (e.g. "1.0.143"), when known. */
  appVersion: string | null
  /** Which phone app this is, and the builds to tell the person about. */
  platform: 'android' | 'ios' | null
  installedBuild: number | null
  installedVersion: string | null
  latestBuild: number | null
}

/** "1.0.53" or "53" → 53; anything else → null. */
export function buildNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) && value >= 0 ? value : null
  if (typeof value !== 'string' || !value.trim()) return null
  const last = value.trim().split('.').pop()!
  const n = Number(last)
  return Number.isInteger(n) && n >= 0 ? n : null
}

export function decideUpdate(
  info: VersionInfo,
  local: { build: string; platform: 'android' | 'ios' | null; appBuild: number | null; appVersion?: string | null },
): UpdateState {
  const siteNewer = Boolean(info.build) && Boolean(local.build) && info.build !== local.build
  const site: UpdateLevel = !siteNewer ? 'current' : info.release?.required ? 'required' : 'available'

  let app: UpdateLevel = 'current'
  let appUrl: string | null = null
  let appVersion: string | null = null
  if (local.platform && local.appBuild != null) {
    const p = local.platform === 'android' ? info.android : info.ios
    appUrl = p.url
    appVersion = local.platform === 'android' ? info.android.latest_version : (info.ios.latest_version ?? null)
    // A lowest build above the newest one published cannot be met by anyone
    // (a typo on the Updates page, say): do not block people on it, only offer
    // the newest app.
    const reachable = p.minimum != null && (p.latest_build == null || p.latest_build >= p.minimum)
    if (reachable && local.appBuild < p.minimum!) app = 'required'
    else if (p.latest_build != null && local.appBuild < p.latest_build) app = 'available'
  }
  // Nowhere to get it from: do not ask for the impossible.
  if (app !== 'current' && !appUrl) app = 'current'
  return {
    site,
    app,
    appUrl,
    appVersion,
    platform: local.platform,
    installedBuild: local.appBuild,
    installedVersion: local.appVersion ?? null,
    latestBuild: local.platform === 'android' ? info.android.latest_build : local.platform === 'ios' ? info.ios.latest_build : null,
  }
}

/** Only recent notes are worth showing to someone who has not seen them. */
export const NOTES_FRESH_DAYS = 14

export function shouldShowNotes(release: ReleaseNote | null, seenId: string | null, now = Date.now()) {
  if (!release || release.id === seenId) return false
  return now - Date.parse(release.created_at) <= NOTES_FRESH_DAYS * 86_400_000
}

/**
 * The lowest build this person may use: the office's lowest build for
 * everyone, or higher once they have had all three "Please update Xtend"
 * reminders for a newer build and the grace time is over (migration 0113).
 */
export function lowestAllowed(minimum: number | null, forced: number | null): number | null {
  if (minimum == null) return forced ?? null
  if (forced == null) return minimum
  return Math.max(minimum, forced)
}

export type InstallStatus = 'current' | 'old_site' | 'old_app' | 'must_update'

/**
 * Where one person's phone stands, for the Updates page: below the lowest
 * build allowed, an older app than the newest, or the newest app but not
 * yet reloaded onto the newest site.
 */
export function installStatus(
  install: { platform: string; app_build: number | null; web_build: string | null },
  live: { build: string; android: { latest: number | null; minimum: number | null }; ios: { latest: number | null; minimum: number | null } },
): InstallStatus {
  const p = install.platform === 'android' ? live.android : install.platform === 'ios' ? live.ios : null
  if (p && install.app_build != null) {
    if (p.minimum != null && install.app_build < p.minimum) return 'must_update'
    if (p.latest != null && install.app_build < p.latest) return 'old_app'
  }
  if (install.web_build && live.build && install.web_build !== live.build) return 'old_site'
  return 'current'
}

/**
 * The lowest build one person may use, all rules together: the office's
 * lowest build, the build they were reminded about three times (0113), and,
 * while "install the new app at once" is on (0119), the newest published
 * build itself.
 */
export function requiredBuild(rule: { minimum: number | null; forced: number | null; latest: number | null; atOnce: boolean }): number | null {
  return lowestAllowed(lowestAllowed(rule.minimum, rule.forced), rule.atOnce ? rule.latest : null)
}

/**
 * "At once" (0119) makes the newest published build the lowest allowed. On
 * iPhone that build is the newest one uploaded to TestFlight, which Apple may
 * not have approved yet: the TestFlight link then installs an older build and
 * the person would be told to update to something they cannot get. So on
 * iPhone "at once" only nags (the "ready to install" bar); the office's own
 * lowest build and the three-reminder rule still block, as before. Android
 * installs the exact file published, so "at once" applies in full.
 */
export function atOnceApplies(platform: 'android' | 'ios'): boolean {
  return platform === 'android'
}

/** One line saying which build is installed and which is newest, for the update screens. */
export function versionLine(state: Pick<UpdateState, 'installedBuild' | 'installedVersion' | 'latestBuild' | 'appVersion'>): string | null {
  if (state.installedBuild == null && !state.installedVersion) return null
  const mine = state.installedVersion ? `${state.installedVersion}` : `build ${state.installedBuild}`
  const newest = state.appVersion ?? (state.latestBuild != null ? `build ${state.latestBuild}` : null)
  return newest ? `On your phone: ${mine}. Newest: ${newest}.` : `On your phone: ${mine}.`
}

/** A page left alone this long, with nothing being typed, updates itself to the new site. */
export const AUTO_APPLY_IDLE_MS = 90_000
/** After an automatic update, wait this long before another (no reload loops on a stale cache). */
export const AUTO_APPLY_COOLDOWN_MS = 180_000

/**
 * Whether a waiting (not required) site update should be applied now,
 * without the person pressing "Update now": when they have just come back
 * to the app, or have left it alone a while, and are not in the middle of
 * typing, a dialog or the camera. Pure, so scripts/check-updates.ts can test it.
 */
export function shouldAutoApplySite(x: {
  site: UpdateLevel
  /** Typing in a field, a dialog open, or the camera running. */
  busy: boolean
  idleMs: number
  justReturned: boolean
  /** Time since the last automatic update on this device, if any. */
  sinceLastAutoMs: number | null
}): boolean {
  if (x.site !== 'available' || x.busy) return false
  if (x.sinceLastAutoMs != null && x.sinceLastAutoMs < AUTO_APPLY_COOLDOWN_MS) return false
  return x.justReturned || x.idleMs >= AUTO_APPLY_IDLE_MS
}
