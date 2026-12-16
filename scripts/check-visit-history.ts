/**
 * The marketer's look back over the stores they visited (month or year).
 * Run: npx tsx --tsconfig tsconfig.scripts.json scripts/check-visit-history.ts
 */
import { byMonth, byStore, lastDayOf, neighbours, parsePeriod, periodOptions, type MyVisit } from '@/lib/visit-history'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

let failed = 0
function check(ok: boolean, what: string, detail?: unknown) {
  if (ok) console.log(`ok  : ${what}`)
  else {
    failed++
    console.log(`FAIL: ${what}`, detail ?? '')
  }
}

const today = '2026-12-16'
const march = parsePeriod('2026-03', today)
check(march.kind === 'month' && march.from === '2026-03-01' && march.to === '2026-03-31' && march.label === 'March 2026', 'a past month is whole', march)
const now = parsePeriod(undefined, today)
check(now.key === '2026-12' && now.from === '2026-12-01' && now.to === today, 'no choice means this month, up to today', now)
check(parsePeriod('2027-02', today).key === '2026-12', 'a future month is this month')
check(parsePeriod('nonsense', today).key === '2026-12', 'an odd value is this month')
const y = parsePeriod('2025', today)
check(y.kind === 'year' && y.from === '2025-01-01' && y.to === '2025-12-31', 'a past year is whole', y)
check(parsePeriod('2026', today).to === today, 'this year runs to today')
check(lastDayOf('2028-02') === '2028-02-29' && lastDayOf('2026-02') === '2026-02-28', 'February in a leap year')
check(neighbours(march, today).prev === '2026-02' && neighbours(march, today).next === '2026-04', 'months either side')
check(neighbours(now, today).next === null, 'no month after this one')
check(neighbours(parsePeriod('2020-01', today), today).prev === null, 'nothing before 2020')
const opts = periodOptions(today)
check(opts[0].key === '2026' && opts.some((o) => o.key === '2026-12') && opts.some((o) => o.key === '2025' && o.label === 'All of 2025'), 'the picker offers months and whole years')

const v = (id: string, date: string, store: string, minutes: number, out = true): MyVisit => ({
  id, visit_date: date, store_label: store, outlet_name: null, arrived_at: `${date}T09:00:00Z`, departed_at: out ? `${date}T10:00:00Z` : null, minutes,
})
const visits = [v('1', '2026-03-02', 'Shoprite', 30), v('2', '2026-03-09', 'Shoprite', 45), v('3', '2026-04-01', 'Spar', 20), v('4', '2026-04-02', 'Spar', 99, false)]
const stores = byStore(visits)
check(stores[0].store === 'Shoprite' && stores[0].visits === 2 && stores[0].minutes === 75 && stores[0].lastDate === '2026-03-09', 'stores: most visited first, with time', stores)
check(stores[1].visits === 2 && stores[1].minutes === 20, 'a visit not checked out adds no time', stores[1])
check(JSON.stringify(byMonth(visits)) === JSON.stringify([['2026-04', 2], ['2026-03', 2]]), 'a year by month, newest first')

const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')
const page = read('src/app/field/visits/page.tsx')
check(/\.eq\('user_id', session\.userId\)/.test(page) && /requireSession\(FIELD_ROLES\)/.test(page), 'the page shows only the person\'s own visits')
const route = read('src/app/api/field/visits-report/[format]/route.ts')
check(/\.eq\('user_id', session\.userId\)/.test(route) && /requireApiSession\(FIELD_ROLES\)/.test(route), 'the report holds only their own visits')
check(/\/api\/field\/visits-report\//.test(page) && /optional/i.test(page), 'the report is an optional download')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL VISIT HISTORY CHECKS PASSED')
