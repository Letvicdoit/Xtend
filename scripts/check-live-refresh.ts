/**
 * The dashboard keeps its figures fresh by itself (src/components/admin/
 * live-refresh.tsx): only on the pages that do not already update
 * themselves, about once a minute.
 *
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-live-refresh.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { liveRefreshApplies, LIVE_REFRESH_MS } from '@/lib/live-refresh'

let failed = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'}: ${what}`)
  if (!ok) failed++
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

check(liveRefreshApplies('/admin') && liveRefreshApplies('/admin/attendance') && liveRefreshApplies('/admin/alerts/'), 'the overview, attendance and alerts refresh by themselves')
check(!liveRefreshApplies('/admin/monitor') && !liveRefreshApplies('/admin/messages') && !liveRefreshApplies('/admin/support') && !liveRefreshApplies('/admin/tracking'), 'pages that already update themselves are left alone')
check(!liveRefreshApplies('/admin/users') && !liveRefreshApplies('/admin/outlets') && !liveRefreshApplies('/admin/ai') && !liveRefreshApplies('/admin/guide'), 'pages with forms, settings or long text are not refreshed under you')
check(!liveRefreshApplies('/admin/attendance/photos') && !liveRefreshApplies('/field'), 'only the exact pages, not what is under them')
check(LIVE_REFRESH_MS >= 30_000 && LIVE_REFRESH_MS <= 120_000, 'about once a minute: current without hammering the server')
const src = read('src/components/admin/live-refresh.tsx')
check(/visibilityState !== 'visible'/.test(src) && /aria-modal/.test(src) && /INPUT\|TEXTAREA\|SELECT/.test(src), 'it waits while the tab is hidden, a pop-up is open or someone is typing')
check(/router\.refresh\(\)/.test(src) && !/location\.reload/.test(src), 'it refreshes the data in place, never reloading the page')
check(/<LiveRefresh \/>/.test(read('src/app/admin/layout.tsx')), 'it runs on every dashboard page')

if (failed) {
  console.log(`\n${failed} check(s) FAILED`)
  process.exit(1)
}
console.log('\nALL LIVE REFRESH CHECKS PASSED')
