import 'server-only'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { namedCache } from '@/lib/ttl-cache'
import { NO_BROWSER, type BrowserOk } from '@/lib/app-only'

/**
 * The office's "may use the browser" switches for app-only staff (0137),
 * read with the service key so a sign-in that has no session yet can ask.
 * Kept for a minute: every page an app-only person opens asks. Before 0137
 * is run (or on any error) nobody is let through, as 0084 was.
 */
const cache = namedCache<BrowserOk>('app-only-browser', 1, { shared: true })

export async function appOnlyBrowserOk(): Promise<BrowserOk> {
  return cache.remember('switches', 60_000, async () => {
    const { data, error } = await createAdminSupabase().rpc('app_only_browser_ok')
    if (error || !data) return NO_BROWSER
    const v = data as Partial<BrowserOk>
    return { ios: v.ios === true, android: v.android === true }
  })
}

/** Forget the switches at once after an admin changes one. */
export function forgetAppOnlyBrowserOk() {
  cache.delete('switches')
}
