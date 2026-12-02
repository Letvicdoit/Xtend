/**
 * The live monitor (0120): the helpers word and colour it, and the page,
 * menu and guides are in place.
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-monitor.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ago, blockClass, blockTitle, stateLabel, windowFrom } from '@/lib/monitor'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

check(windowFrom(undefined) === 15 && windowFrom('10') === 10 && windowFrom('30') === 30, 'the window is 10, 15 or 30 minutes, 15 by default')
check(windowFrom('999') === 15 && windowFrom('x') === 15, 'anything else is 15 minutes')
check(ago(null) === 'Not known' && ago(0) === 'Just now' && ago(12) === '12 min ago', 'last heard is worded in minutes', [ago(null), ago(0), ago(12)])
check(ago(60) === '1 h ago' && ago(125) === '2 h 5 min ago', 'last heard is worded in hours', [ago(60), ago(125)])
check(stateLabel('silent') === 'Not heard' && stateLabel('location_off') === 'Location off', 'states have plain names')
check(blockClass({ state: 'off', at_store: null }) === 'bg-destructive', 'location off is red')
check(blockClass({ state: 'silent', at_store: null }) === 'bg-warning', 'not heard is amber')
check(blockClass({ state: 'moving', at_store: null }) === 'bg-brand', 'moving is orange')
check(blockClass({ state: 'still', at_store: 'Shop' }) === 'bg-success', 'still at a store is green')
check(blockClass({ state: 'still', at_store: null }) !== blockClass({ state: 'still', at_store: 'Shop' }), 'still away differs from at a store')
const t = blockTitle({ user_id: 'u', slot_start: '2026-12-02T10:00:00Z', state: 'still', at_store: 'Shoprite' })
check(/11:00/.test(t) && /At Shoprite/.test(t), 'a block says the Lagos time and the store', t)

const page = read('src/app/admin/monitor/page.tsx')
check(page.includes("requireSession(['admin', 'supervisor'])"), 'only admins and supervisors open it')
check(page.includes("supabase.rpc('monitor_now'") && page.includes("supabase.rpc('monitor_slots'"), 'it reads through the database functions, so RLS and teams apply')
check(page.includes('AutoRefresh seconds={300}'), 'it refreshes itself every 5 minutes')
check(read('src/components/admin/admin-nav.tsx').includes("'/admin/monitor'"), 'the menu links to it')
check(read('scripts/test-sql.sh').includes('0120_live_monitor.sql'), 'the migration is in the SQL test run')
check(read('src/app/admin/guide/page.tsx').includes('Live monitor'), 'the admin guide explains it')
check(read('src/app/admin/supervisor-guide/page.tsx').includes('Live monitor'), 'the supervisor guide explains it')
const staff = read('src/components/staff-guide.tsx').toLowerCase()
check(!staff.includes('live monitor'), 'staff are not told about it')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL MONITOR CHECKS PASSED')
