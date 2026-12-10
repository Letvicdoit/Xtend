/**
 * An admin sets the Google lookup limit on Places (2026-12-10, migration
 * 0128).
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-google-limit.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { effectiveLimit } from '@/lib/place-resolve'
import { DEFAULT_GOOGLE_MONTHLY_LOOKUP_LIMIT } from '@/lib/usage-limits'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

check(effectiveLimit(null, undefined) === DEFAULT_GOOGLE_MONTHLY_LOOKUP_LIMIT, 'nothing set anywhere: 20,000')
check(effectiveLimit(null, '5000') === 5000, 'not set on the dashboard: the server setting applies')
check(effectiveLimit(null, 'none') === null && effectiveLimit(null, '0') === null, 'and the server can say no limit')
check(effectiveLimit(1500, '5000') === 1500, 'a limit set on the dashboard wins over the server setting')
check(effectiveLimit(0, '5000') === null, '0 on the dashboard is no limit')
check(effectiveLimit(-5, '5000') === 5000, 'a bad saved number falls back to the server setting')

const sql = read('supabase/migrations/0128_google_limit_setting.sql')
check(/google_monthly_limit between 0 and 10000000/.test(sql) && /function public\.set_google_monthly_limit[\s\S]*is_admin\(\)/.test(sql), 'a number from 0 to 10,000,000, set by admins only')
check(/'google_limit\.set'/.test(sql), 'each change is audited')
check(read('scripts/test-sql.sh').includes('0128_google_limit_setting.sql'), 'the migration is in the SQL test run')
const geo = read('src/lib/geocode.ts')
check(geo.includes('effectiveLimit(await limitSetting(db)') && geo.includes("google_monthly_limit"), 'Google is asked only within the limit in force')
check(/60_000/.test(geo.match(/async function limitSetting[\s\S]*?\n}\n/)?.[0] ?? ''), 'the saved limit is read at most once a minute')
const route = read('src/app/api/admin/google-limit/route.ts')
check(route.includes("requireApiSession(['admin'])") && route.includes("rpc('set_google_monthly_limit'"), 'the setting is saved by admins through the database')
const ui = read('src/components/admin/google-limit-setting.tsx')
check(ui.includes('Save limit') && ui.includes('No limit') && ui.includes("Use the server&apos;s setting"), 'Places offers a number, no limit, or the server setting')
check(read('src/app/admin/places/page.tsx').includes('savedLimit') && read('src/components/admin/place-lookups.tsx').includes('<GoogleLimitSetting'), 'it is on the Places page beside the lookups used')
check(read('src/app/admin/guide/page.tsx').includes('Monthly limit on Google requests'), 'the admin guide explains it')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL GOOGLE LIMIT CHECKS PASSED')
