import { createServerSupabase } from '@/lib/supabase/server'
import { DEFAULT_IOS_APP_URL, publishedAndroidApk, publishedIosApp } from '@/lib/app-release'
import { atOnceApplies, requiredBuild, type ReleaseNote, type VersionInfo } from '@/lib/app-update'
import { namedCache } from '@/lib/ttl-cache'

export const dynamic = 'force-dynamic'

const FIELD = new Set(['merchandiser', 'marketer'])

// Every open page asks this every ten minutes. The minimum builds and the
// newest "What's new" notes are the same rows for everybody, and a person's
// role hardly ever changes, so they are read once in a while, not on every
// call. A failed read is never kept (ttl 0).
interface Shared {
  minimum: { android: number | null; ios: number | null } | null
  releases: (ReleaseNote & { audience: string })[]
  /** The newest phone app must be installed at once (0119). */
  atOnce: boolean
  ok: boolean
}
// Shared through Redis when it is set up, so every app container reads once.
const shared = namedCache<Shared>('version-shared', 2, { shared: true })
const roles = namedCache<string>('version-roles', 2000, { shared: true })
// The builds one person must install (0113): reminded three times and the
// grace time is over. Read every few minutes, not on every check.
interface Forced {
  android: number | null
  ios: number | null
  ok: boolean
}
const forcedBuilds = namedCache<Forced>('version-forced', 2000, { shared: true })
const FORCED_TTL_MS = 5 * 60_000
const SHARED_TTL_MS = 60_000
const ROLE_TTL_MS = 5 * 60_000

/**
 * What is live now, for UpdateManager: this deploy's build id, the newest
 * phone apps and the lowest builds still allowed, and (signed in) the
 * newest "What's new" for this person. A person who had all three update
 * reminders (0082) and let the grace time pass gets the newest build they
 * were told about as their lowest allowed (0113); with "install the new
 * app at once" on, the newest published build is the lowest allowed (0119). Public: a signed-out page still
 * needs to know it is out of date.
 */
export async function GET() {
  const info: VersionInfo = {
    build: process.env.NEXT_PUBLIC_BUILD_ID ?? '',
    android: { latest_build: null, latest_version: null, minimum: null, url: '/download' },
    ios: { latest_build: null, latest_version: null, minimum: null, url: process.env.IOS_APP_URL || null },
    release: null,
  }

  const envAndroid = Number(process.env.ANDROID_LATEST_BUILD)
  if (process.env.ANDROID_APK_URL) {
    info.android.url = process.env.ANDROID_APK_URL
    if (Number.isInteger(envAndroid)) info.android.latest_build = envAndroid
  } else {
    const apk = await publishedAndroidApk()
    if (apk) {
      info.android.latest_build = Number.isInteger(envAndroid) ? envAndroid : apk.build
      info.android.latest_version = apk.version
    }
  }
  // IOS_LATEST_BUILD wins; otherwise the newest build the workflow put on
  // TestFlight (the "ios" release), with its link when IOS_APP_URL is unset.
  const envIos = Number(process.env.IOS_LATEST_BUILD)
  const ios = await publishedIosApp()
  info.ios.latest_build = Number.isInteger(envIos) ? envIos : (ios?.build ?? null)
  info.ios.latest_version = Number.isInteger(envIos) ? null : (ios?.version ?? null)
  if (!info.ios.url) info.ios.url = ios?.url ?? DEFAULT_IOS_APP_URL

  try {
    const supabase = await createServerSupabase()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (user) {
      const [role, rows, forced] = await Promise.all([
        roles.remember(
          user.id,
          (r) => (r ? ROLE_TTL_MS : 0),
          async () => {
            const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
            return (data as { role?: string } | null)?.role ?? ''
          },
        ),
        shared.remember(
          'rows',
          (v) => (v.ok ? SHARED_TTL_MS : 0),
          async () => {
            const [minimum, releases, atOnce] = await Promise.all([
              supabase.from('app_minimum_builds').select('android, ios').maybeSingle(),
              supabase
                .from('app_releases')
                .select('id, title, notes, required, audience, created_at')
                .is('withdrawn_at', null)
                .order('created_at', { ascending: false })
                .limit(5),
              supabase.rpc('app_force_at_once'),
            ])
            return {
              minimum: (minimum.data as Shared['minimum']) ?? null,
              releases: (releases.data ?? []) as Shared['releases'],
              // Before 0119 the function is missing: the reminders rule alone.
              atOnce: !atOnce.error && atOnce.data === true,
              ok: !minimum.error && !releases.error,
            }
          },
        ),
        forcedBuilds.remember(
          user.id,
          (v) => (v.ok ? FORCED_TTL_MS : 0),
          async () => {
            const { data, error } = await supabase.rpc('my_required_app_builds')
            const row = (Array.isArray(data) ? data[0] : data) as { android?: number | null; ios?: number | null } | null
            return { android: row?.android ?? null, ios: row?.ios ?? null, ok: !error }
          },
        ),
      ])
      const field = FIELD.has(role)
      // Below this build the app cannot be used until the new one is installed.
      // With "at once" on (0119), anything older than the newest app.
      info.android.minimum = requiredBuild({
        minimum: rows.minimum?.android ?? null,
        forced: forced.android,
        latest: info.android.latest_build,
        atOnce: rows.atOnce,
      })
      info.ios.minimum = requiredBuild({
        minimum: rows.minimum?.ios ?? null,
        forced: forced.ios,
        latest: info.ios.latest_build,
        // TestFlight may not offer the newest upload yet: never force it.
        atOnce: rows.atOnce && atOnceApplies('ios'),
      })
      const mine = rows.releases.find(
        (r) => r.audience === 'everyone' || (r.audience === 'field') === field,
      )
      if (mine) {
        const { audience: _audience, ...note } = mine
        info.release = note
      }
    }
  } catch {
    // Before 057, or the database is busy: the build id alone still works.
  }

  return Response.json(info, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
}
