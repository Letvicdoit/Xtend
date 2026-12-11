/**
 * Which dashboard pages refresh their data by themselves (LiveRefresh), and
 * how often. Pure, so scripts/check-live-refresh.ts can test it. Left out:
 * pages that already update themselves (monitor, messages, support,
 * tracking), and pages with long forms or maps.
 */
export const LIVE_REFRESH_MS = 60_000

const PAGES = [
  '/admin',
  '/admin/attendance',
  '/admin/visits',
  '/admin/alerts',
  '/admin/integrity',
  '/admin/store-requests',
  '/admin/leave',
  '/admin/excuses',
  '/admin/marketer-reports',
  '/admin/store-counts',
  '/admin/photos',
  '/admin/notifications',
  '/admin/analytics',
]

export function liveRefreshApplies(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/'
  return PAGES.includes(path)
}
