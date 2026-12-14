/**
 * Checks how Xtend decides what to say about updates (src/lib/app-update.ts):
 * a newer site, a newer or required phone app, "What's new" once, and where
 * each person stands on the Updates page.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-updates.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { AUTO_APPLY_COOLDOWN_MS, AUTO_APPLY_IDLE_MS, atOnceApplies, shouldAutoApplySite, buildNumber, decideUpdate, installStatus, lowestAllowed, requiredBuild, shouldShowNotes, versionLine, type VersionInfo } from '@/lib/app-update'
import { lagosHour, noticeHour, updateNoticeMessage } from '@/lib/app-update-notice'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  console.log(`${ok ? 'ok  ' : 'FAIL'}: ${label}${ok ? '' : ` (got ${JSON.stringify(got)})`}`)
  if (!ok) failed++
}

const now = Date.parse('2026-10-14T10:00:00Z')
const note = { id: 'r1', title: 'Faster pages', notes: '', required: false, created_at: '2026-10-13T09:00:00Z' }
const info = (over: Partial<VersionInfo> = {}): VersionInfo => ({
  build: 'B2',
  android: { latest_build: 60, latest_version: '1.0.60', minimum: null, url: '/download' },
  ios: { latest_build: null, minimum: null, url: null },
  release: note,
  ...over,
})

check(buildNumber('1.0.53') === 53 && buildNumber('53') === 53 && buildNumber(7) === 7, 'build numbers from "1.0.53", "53" or 7')
check(buildNumber('') === null && buildNumber('abc') === null && buildNumber(-1) === null, 'nothing usable gives no build')

let s = decideUpdate(info(), { build: 'B2', platform: null, appBuild: null })
check(s.site === 'current' && s.app === 'current', 'same build in a browser: nothing to do', s)
s = decideUpdate(info(), { build: 'B1', platform: null, appBuild: null })
check(s.site === 'available', 'an older page is offered the update', s)
s = decideUpdate(info({ release: { ...note, required: true } }), { build: 'B1', platform: null, appBuild: null })
check(s.site === 'required', 'a required release makes the update required', s)
s = decideUpdate(info(), { build: '', platform: null, appBuild: null })
check(s.site === 'current', 'a page that does not know its build is not nagged', s)

s = decideUpdate(info(), { build: 'B2', platform: 'android', appBuild: 58 })
check(s.app === 'available' && s.appUrl === '/download' && s.appVersion === '1.0.60', 'an older Android app is offered the new one', s)
s = decideUpdate(info({ android: { latest_build: 60, latest_version: '1.0.60', minimum: 59, url: '/download' } }), { build: 'B2', platform: 'android', appBuild: 58 })
check(s.app === 'required', 'below the lowest build allowed it must be installed', s)
s = decideUpdate(info(), { build: 'B2', platform: 'android', appBuild: 60 })
check(s.app === 'current', 'the newest app is left alone', s)
s = decideUpdate(info({ ios: { latest_build: 5, minimum: 4, url: null } }), { build: 'B2', platform: 'ios', appBuild: 3 })
check(s.app === 'current', 'no iPhone link published: nobody is asked for the impossible', s)
s = decideUpdate(info({ ios: { latest_build: 5, minimum: 4, url: 'https://testflight.apple.com/join/x' } }), { build: 'B2', platform: 'ios', appBuild: 3 })
check(s.app === 'required' && s.appUrl!.startsWith('https://testflight'), 'with a link, an iPhone below the lowest build must update', s)
s = decideUpdate(info(), { build: 'B2', platform: 'android', appBuild: null })
check(s.app === 'current', 'an app too old to say its build is only checked for the site', s)

check(shouldShowNotes(note, null, now), 'new notes are shown')
check(!shouldShowNotes(note, 'r1', now), 'only once')
check(!shouldShowNotes({ ...note, created_at: '2026-09-01T09:00:00Z' }, null, now), 'old notes are not shown to someone new')
check(!shouldShowNotes(null, null, now), 'no notes, nothing shown')

const live = { build: 'B2', android: { latest: 60, minimum: 55 }, ios: { latest: null, minimum: null } }
check(installStatus({ platform: 'android', app_build: 60, web_build: 'B2' }, live) === 'current', 'newest app and site: up to date')
check(installStatus({ platform: 'android', app_build: 60, web_build: 'B1' }, live) === 'old_site', 'newest app, old site: not reloaded yet')
check(installStatus({ platform: 'android', app_build: 57, web_build: 'B2' }, live) === 'old_app', 'older app')
check(installStatus({ platform: 'android', app_build: 50, web_build: 'B2' }, live) === 'must_update', 'below the lowest allowed: must update')
check(installStatus({ platform: 'web', app_build: null, web_build: 'B2' }, live) === 'current', 'a browser on the newest site is up to date')

// --- Forced after three reminders (0113).
check(lowestAllowed(null, null) === null && lowestAllowed(55, null) === 55 && lowestAllowed(null, 60) === 60
  && lowestAllowed(55, 60) === 60 && lowestAllowed(62, 60) === 62, 'the lowest build allowed is the higher of the two')
s = decideUpdate(info({ android: { latest_build: 60, latest_version: '1.0.60', minimum: lowestAllowed(null, 60), url: '/download' } }), { build: 'B2', platform: 'android', appBuild: 58 })
check(s.app === 'required', 'reminded three times and still on the old app: it must be installed', s)
s = decideUpdate(info({ android: { latest_build: 61, latest_version: '1.0.61', minimum: lowestAllowed(null, 60), url: '/download' } }), { build: 'B2', platform: 'android', appBuild: 60 })
check(s.app === 'available', 'once installed it works again; a newer build is only offered', s)

// --- Required at once (0119).
check(requiredBuild({ minimum: null, forced: null, latest: 61, atOnce: true }) === 61, 'at once: the newest build is the lowest allowed')
check(requiredBuild({ minimum: null, forced: null, latest: 61, atOnce: false }) === null, 'switched off: only the other rules')
check(requiredBuild({ minimum: 55, forced: 58, latest: 61, atOnce: false }) === 58, 'switched off: the reminders rule still applies')
check(requiredBuild({ minimum: 63, forced: null, latest: 61, atOnce: true }) === 63, 'the office\'s lowest build still wins when higher')
check(requiredBuild({ minimum: null, forced: null, latest: null, atOnce: true }) === null, 'no published app: nobody is forced')
s = decideUpdate(info({ android: { latest_build: 61, latest_version: '1.0.61', minimum: requiredBuild({ minimum: null, forced: null, latest: 61, atOnce: true }), url: '/download' } }), { build: 'B2', platform: 'android', appBuild: 60 })
check(s.app === 'required', 'at once: one build behind and the new app must be installed', s)
s = decideUpdate(info({ android: { latest_build: 61, latest_version: '1.0.61', minimum: requiredBuild({ minimum: null, forced: null, latest: 61, atOnce: true }), url: '/download' } }), { build: 'B2', platform: 'android', appBuild: 61 })
check(s.app === 'current', 'at once: the newest app carries on', s)

// --- Telling people about a new phone app (0082).
check(lagosHour(new Date('2026-11-10T05:59:00Z')) === 6 && lagosHour(new Date('2026-11-10T23:30:00Z')) === 0,
  'Lagos is an hour ahead of UTC')
check(!noticeHour(new Date('2026-11-10T05:30:00Z')) && noticeHour(new Date('2026-11-10T06:00:00Z'))
  && noticeHour(new Date('2026-11-10T18:59:00Z')) && !noticeHour(new Date('2026-11-10T19:00:00Z')),
  'the new-app notice is sent from 07:00 to 19:59 Lagos time, never at night')
{
  const first = updateNoticeMessage('android', '1.0.124', 1)
  const again = updateNoticeMessage('android', '1.0.124', 2)
  const ios = updateNoticeMessage('ios', null, 1)
  check(first.title === 'A new Xtend app is ready' && first.body.startsWith('Xtend 1.0.124 is ready to install.')
    && /Get it/.test(first.body) && first.title.length <= 80 && first.body.length <= 400,
    'the first notice names the version and says where to get it', first)
  check(again.title === 'Please update Xtend', 'a reminder says so', again)
  const last = updateNoticeMessage('android', '1.0.124', 3)
  check(last.title === 'Last reminder: update Xtend now' && /stop working/.test(last.body) && last.body.length <= 400,
    'the third reminder says it is the last and the old app will stop', last)
  check(!/stop working/.test(again.body), 'earlier reminders do not threaten', again)
  check(ios.body.startsWith('A new Xtend app is ready to install.') && /TestFlight/.test(ios.body), 'iPhone: TestFlight', ios)
  check(!/monitor|track|location/i.test(first.body + again.body + ios.body), 'the notice says nothing about monitoring')
}
{
  const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')
  const manager = read('src/components/update-manager.tsx')
  check(!/xt_snooze/.test(manager) && /setSnoozed\(\{ site: 0, app: 0 \}\)/.test(manager) && /SNOOZE_MS = 15 \* 60_000/.test(manager),
    '"Later" lasts only until Xtend is opened again (15 minutes at most), and is never kept')
  check(/if \(!state \|\| onDownloadPage\) return null/.test(manager) && /startsWith\('\/download'\)/.test(manager),
    'the "must update" screen never covers the download page it sends people to')
  check(/app_updates: \(\) => flushAppUpdateNotices\(\)/.test(read('src/app/api/cron/alerts/route.ts')),
    'the five-minute job sends the new-app notices')
  // After the last reminder (0113): their lowest build is the one they were told about.
  const version = read('src/app/api/version/route.ts')
  check(/my_required_app_builds/.test(version) && /forced: forced\.android/.test(version) && /forced: forced\.ios/.test(version),
    'the version check raises the lowest build for someone reminded three times')
  // At once (0119): the newest app is the lowest allowed while the switch is on.
  check(/rpc\('app_force_at_once'\)/.test(version) && /latest: info\.android\.latest_build,\s*atOnce: rows\.atOnce/.test(version)
    && /latest: info\.ios\.latest_build,[\s\S]*?atOnce: rows\.atOnce && atOnceApplies\('ios'\)/.test(version),
    'the version check requires the newest app at once when the office says so (Android; iPhone only nags)')
  check(/rpc\('set_force_app_at_once'/.test(read('src/app/api/admin/updates/route.ts'))
    && /app\.force_update_at_once/.test(read('src/app/api/admin/updates/route.ts')),
    'switching "at once" goes through the database and is audited')
  check(/row\.times >= LAST_REMINDER \? 'last'/.test(read('src/lib/app-update-notices.ts')),
    'the last reminder is sent with its own words, not grouped with the others')
}


check(atOnceApplies('android') && !atOnceApplies('ios'), '"at once" forces Android only: TestFlight may not offer the newest iPhone build yet')
{
  const st = decideUpdate(info({ android: { latest_build: 61, latest_version: '1.0.61', minimum: 61, url: '/download' } }), { build: 'B2', platform: 'android', appBuild: 58, appVersion: '1.0.58' })
  check(versionLine(st) === 'On your phone: 1.0.58. Newest: 1.0.61.', 'the update screen says which version is installed and which is newest', versionLine(st))
  const st2 = decideUpdate(info({ ios: { latest_build: 143, latest_version: '1.0.143', minimum: null, url: 'https://testflight.apple.com/join/x' } }), { build: 'B2', platform: 'ios', appBuild: 141 })
  check(versionLine(st2) === 'On your phone: build 141. Newest: 1.0.143.' && st2.app === 'available', 'iPhone with no minimum is only told "ready to install"', { line: versionLine(st2), app: st2.app })
  check(versionLine(decideUpdate(info(), { build: 'B2', platform: null, appBuild: null })) === null, 'a browser has no app version line')
}

{
  const st = decideUpdate(info({ android: { latest_build: 143, latest_version: '1.0.143', minimum: 150, url: '/download' } }), { build: 'B2', platform: 'android', appBuild: 143 })
  check(st.app === 'current', 'a lowest build above the newest published one never blocks (nobody could install it)', st.app)
  const st2 = decideUpdate(info({ android: { latest_build: 143, latest_version: '1.0.143', minimum: 150, url: '/download' } }), { build: 'B2', platform: 'android', appBuild: 140 })
  check(st2.app === 'available', '...it only offers the newest app', st2.app)
  const st3 = decideUpdate(info({ android: { latest_build: null, latest_version: null, minimum: 150, url: 'https://play.google.com/x' } }), { build: 'B2', platform: 'android', appBuild: 140 })
  check(st3.app === 'required', 'an unknown newest build (a store link) still enforces the lowest build', st3.app)
}

{
  const base = { site: 'available' as const, busy: false, idleMs: 0, justReturned: false, sinceLastAutoMs: null }
  check(shouldAutoApplySite({ ...base, justReturned: true }), 'a waiting site update applies when the person comes back to the app')
  check(shouldAutoApplySite({ ...base, idleMs: AUTO_APPLY_IDLE_MS }) && !shouldAutoApplySite({ ...base, idleMs: AUTO_APPLY_IDLE_MS - 1 }), '...or once the page has been left alone long enough')
  check(!shouldAutoApplySite({ ...base, busy: true, justReturned: true, idleMs: 999999 }), '...never while typing, in a dialog or with the camera on')
  check(!shouldAutoApplySite({ ...base, site: 'current', justReturned: true }), '...and only when there is a new version')
  check(!shouldAutoApplySite({ ...base, justReturned: true, sinceLastAutoMs: AUTO_APPLY_COOLDOWN_MS - 1 }) && shouldAutoApplySite({ ...base, justReturned: true, sinceLastAutoMs: AUTO_APPLY_COOLDOWN_MS }), 'one automatic update at a time: no reload loops')
}

if (failed) {
  console.log(`\n${failed} check(s) FAILED`)
  process.exit(1)
}
console.log('\nALL UPDATE CHECKS PASSED')
