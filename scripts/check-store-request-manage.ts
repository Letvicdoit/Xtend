/**
 * View, approve, edit, take back or delete a store request (2026-12-10,
 * migration 0127).
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-store-request-manage.ts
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

const sql = read('supabase/migrations/0127_store_request_manage.sql')
for (const fn of ['edit_store_request', 'revoke_store_request', 'delete_store_request']) {
  check(new RegExp(`function public\\.${fn}[\\s\\S]*is_admin\\(\\) or \\(r\\.id is not null and public\\.supervises_user\\(r\\.user_id\\)\\)`).test(sql), `${fn}: an admin or the person's supervisor only`)
}
check(/r\.status <> 'pending'[\s\S]*Only a request that is still waiting/.test(sql), 'only a waiting request is edited')
check(/google_status = case when moved then 'unchecked'/.test(sql), 'an edited request is no longer marked as checked by Google')
check(/delete from public\.staff_outlets where user_id = r\.user_id and outlet_id = r\.outlet_id/.test(sql) && /foreign_key_violation/.test(sql) && /others = 0/.test(sql), 'taking back removes the allocation, and the store only when nobody else uses it')
check(/'store_request\.edit'/.test(sql) && /'store_request\.revoke'/.test(sql) && /'store_request\.delete'/.test(sql), 'each is audited')
check(read('scripts/test-sql.sh').includes('0127_store_request_manage.sql'), 'the migration is in the SQL test run')
const route = read('src/app/api/admin/store-requests/[id]/route.ts')
check(route.includes('export async function PATCH') && route.includes("rpc('edit_store_request'") && route.includes('export async function DELETE') && route.includes("rpc('delete_store_request'"), 'edit and delete go through the database')
check((route.match(/requireApiSession\(\['admin', 'supervisor'\]\)/g) ?? []).length >= 3, 'for admins and supervisors')
const revoke = read('src/app/api/admin/store-requests/[id]/revoke/route.ts')
check(revoke.includes("rpc('revoke_store_request'") && revoke.includes('notifyUsers') && revoke.includes('Your store request is open again'), 'taking back goes through the database and tells the person, approved or declined')
check((route.match(/notifyUsers\(/g) ?? []).length >= 3 && route.includes('Your store request was updated') && route.includes('Your store request was removed'), 'approving or declining, editing and deleting each tell the person')
const ui = read('src/components/admin/store-requests-panel.tsx')
check(ui.includes('Save changes') && ui.includes('Take back and reconsider') && ui.includes('Delete') && ui.includes('View on Google Maps'), 'the page can edit, take back, delete and view')
check(ui.includes('window.confirm'), 'taking back and deleting ask first')
check(read('src/app/admin/store-requests/page.tsx').includes('<AnsweredCard'), 'answered requests are shown with those buttons')
check(read('src/app/admin/guide/page.tsx').includes('Take back and reconsider'), 'the admin guide explains it')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL STORE REQUEST MANAGE CHECKS PASSED')
