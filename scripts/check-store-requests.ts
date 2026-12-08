/**
 * Staff suggest a store, the admin approves it (0121): the routes, pages,
 * switch and guides are in place, and the rules live in Postgres.
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-store-requests.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

const sql = read('supabase/migrations/0121_store_requests.sql')
check(/store_requests_on boolean not null default true/.test(sql), 'a switch on system_settings, on by default')
check(/function public\.decide_store_request[\s\S]*is_admin\(\)/.test(sql), 'only an admin decides')
check(/insert into public\.staff_outlets/.test(sql) && /insert into public\.outlets/.test(sql), 'approving adds the store and allocates it in the database')
check(/store_name_key\(o\.name\) = public\.store_name_key\(r\.name\)/.test(sql), 'an existing store of that name is reused, not added twice')
check(/revoke all on public\.store_requests from anon, authenticated/.test(sql), 'nobody writes the table directly')
check(/'stores:store_requests'/.test(sql), 'a test-run reset clears them')

const submit = read('src/app/api/store-requests/route.ts')
check(submit.includes('FIELD_ROLES') && submit.includes('placeFromMapLink') && submit.includes("rpc('submit_store_request'"), 'staff send a link; the server reads its position and saves through the database')
check(submit.includes('store_requests_enabled') && submit.includes('notifyWatchers'), 'it respects the switch and tells the office')
const decide = read('src/app/api/admin/store-requests/[id]/route.ts')
check(decide.includes("requireApiSession(['admin', 'supervisor'])") && decide.includes("rpc('decide_store_request'") && decide.includes('notifyUsers'), 'the admin answers through the database and the person is told')
check(read('src/app/api/admin/store-requests/route.ts').includes("rpc('set_store_requests_on'"), 'the admin switch is saved through the database (audited there)')

const account = read('src/app/field/account/page.tsx')
check(account.includes("rpc('store_requests_enabled')") && account.includes('/field/store-request'), 'staff see Add a store only while it is on')
check(read('src/app/field/store-request/page.tsx').includes('store_requests_enabled'), 'the phone page also checks the switch')
check(read('src/app/admin/store-requests/page.tsx').includes("requireSession(['admin', 'supervisor'])"), 'the page is for admins and supervisors (a supervisor answers their own team\u2019s)')
check(read('src/components/admin/admin-nav.tsx').includes("'/admin/store-requests'"), 'the menu links to it')
check(read('src/app/admin/guide/page.tsx').includes('Store requests'), 'the admin guide explains it')
check(read('src/components/staff-guide.tsx').includes('How do I add a store that is not on Xtend?'), 'the staff guide explains how to send a store')
check(read('scripts/test-sql.sh').includes('0121_store_requests.sql'), 'the migration is in the SQL test run')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL STORE REQUEST CHECKS PASSED')
