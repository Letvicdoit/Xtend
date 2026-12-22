import { isAppRequest } from '@/lib/app-agent'

/**
 * "Use the app" (migration 0084): an admin can require a merchandiser or
 * marketer to use the Xtend phone app. In a browser (or an installed web
 * page) they are sent to a page that tells them to download it, and signing
 * in from a browser is refused. Pure on purpose, so
 * scripts/check-app-only.ts can test it.
 *
 * The apps put "XtendApp" in their user agent, and the middleware leaves the
 * xt_app cookie for the page loads Android's service worker makes without it
 * (src/lib/app-agent.ts). Anyone can send either, so this steers people to
 * the app; it is not a security control.
 */

/** Only these accounts are held to it: office accounts always use the web. */
export const APP_ONLY_ROLES = ['merchandiser', 'marketer'] as const

export const APP_ONLY_MESSAGE =
  'Your account must use the Xtend app. Download it at /download, then sign in there.'
export const APP_ONLY_CODE = 'app_only'
export const APP_ONLY_PATH = '/app-only'

/**
 * Which phones may keep the browser although their owner is app-only (0137):
 * the office's two switches on the Staff page. Both off is 0084 as it was.
 */
export interface BrowserOk {
  ios: boolean
  android: boolean
}
export const NO_BROWSER: BrowserOk = { ios: false, android: false }

/** The phone a browser runs on, from its user agent; null for a computer or unknown. */
export function phonePlatform(userAgent: string | null | undefined): 'ios' | 'android' | null {
  if (!userAgent) return null
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios'
  if (/Android/i.test(userAgent)) return 'android'
  return null
}

export function appOnlyBlocks(
  profile: { role: string; app_only?: boolean | null } | null | undefined,
  userAgent: string | null | undefined,
  appCookie?: string | null,
  browserOk: BrowserOk = NO_BROWSER,
): boolean {
  if (!profile || profile.app_only !== true) return false
  if (!(APP_ONLY_ROLES as readonly string[]).includes(profile.role)) return false
  if (isAppRequest(userAgent, appCookie)) return false
  // The office let this kind of phone keep the browser (0137). A computer never.
  const phone = phonePlatform(userAgent)
  return !(phone && browserOk[phone])
}
