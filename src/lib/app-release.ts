/**
 * The phone apps the mobile workflow publishes on GitHub
 * (.github/workflows/mobile.yml):
 *
 *   android  the "android" release, whose xtend.apk is replaced on every
 *            build of the production branch;
 *   ios      the "ios" release, updated after each TestFlight upload: its
 *            title carries the version and its notes the TestFlight link
 *            (the repository variable IOS_TESTFLIGHT_URL).
 *
 * Looked up at most every ten minutes, so the download page keeps well
 * inside GitHub's limit for anonymous requests. Null when the repo is
 * private, nothing is published yet, or GitHub cannot be reached.
 */
import { namedCache } from '@/lib/ttl-cache'

const REPO = process.env.APP_RELEASE_REPO || 'abahvictor360-sketch/Xtend'

/**
 * The TestFlight public link (the mobile workflow's XTEND_TESTFLIGHT_URL
 * default). Used when the "ios" release cannot be read: GitHub's anonymous
 * limit is shared with other sites on the same servers, so the lookup can
 * fail for a while, and the iPhone button must not fall back to "coming soon".
 */
export const DEFAULT_IOS_APP_URL = 'https://testflight.apple.com/join/aX7m5RhJ'
const ASSET = 'xtend.apk'

export interface PublishedApk {
  url: string
  version: string | null
  /** The Android versionCode: the workflow's run number, the last part of the version. */
  build: number | null
}

export interface PublishedIosApp {
  /** The TestFlight invite (or App Store link) from the release notes; null when none was set. */
  url: string | null
  version: string | null
  /** The iOS build number (CFBundleVersion): the last part of the version. */
  build: number | null
}

interface Release {
  name?: string | null
  body?: string | null
  assets?: { name: string; browser_download_url: string }[]
}

// GitHub allows 60 anonymous calls an hour. Next keeps a good answer for ten
// minutes; this also remembers "nothing there" (a missing tag, a timeout) for
// five, so a broken lookup is not retried on every page's version check.
const apkCache = namedCache<PublishedApk | null>('published-apk', 2, { shared: true })
const iosCache = namedCache<PublishedIosApp | null>('published-ios', 2, { shared: true })

const ttl = (v: unknown) => (v ? 10 * 60_000 : 5 * 60_000)

export async function publishedAndroidApk(): Promise<PublishedApk | null> {
  return apkCache.remember('apk', ttl, async () => {
    const release = await lookupRelease('android')
    const apk = release?.assets?.find((a) => a.name === ASSET)
    if (!release || !apk) return null
    return { url: apk.browser_download_url, ...versionOf(release) }
  })
}

export async function publishedIosApp(): Promise<PublishedIosApp | null> {
  return iosCache.remember('ios', ttl, async () => {
    const release = await lookupRelease('ios')
    if (!release) return null
    const { version, build } = versionOf(release)
    if (build == null) return null
    return { url: iosLinkIn(release.body) ?? DEFAULT_IOS_APP_URL, version, build }
  })
}

/** The first TestFlight or App Store link in the release notes. */
export function iosLinkIn(text: string | null | undefined): string | null {
  const m = (text ?? '').match(/https:\/\/(?:testflight\.apple\.com|apps\.apple\.com)\/[^\s)<>"']+/)
  return m ? m[0] : null
}

function versionOf(release: Release): { version: string | null; build: number | null } {
  const version = release.name?.match(/\d+\.\d+\.\d+/)?.[0] ?? null
  const build = version ? Number(version.split('.')[2]) : NaN
  return { version, build: Number.isFinite(build) ? build : null }
}

async function lookupRelease(tag: string): Promise<Release | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/${tag}`, {
      headers: { Accept: 'application/vnd.github+json' },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return null
    return (await res.json()) as Release
  } catch {
    return null
  }
}
