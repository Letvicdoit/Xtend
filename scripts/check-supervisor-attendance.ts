/**
 * A supervisor can do, for their own team, what an admin can under
 * Attendance (2026-12-09): resolve alerts, and fix a day, hold a clock-out
 * and flag a photo for anyone they supervise, not only direct reports.
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-supervisor-attendance.ts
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

const sql = read('supabase/migrations/0124_supervisor_resolves_alerts.sql')
check(/function public\.resolve_alert[\s\S]*supervises_user\(who\)/.test(sql), 'resolving one alert allows the person\u2019s supervisor')
check(/not public\.is_admin\(\) and exists[\s\S]*not public\.supervises_user\(a\.user_id\)/.test(sql), 'a list with another team\u2019s alert resolves nothing')
check(/insert into public\.audit_log[\s\S]*'alert\.resolve'/.test(sql), 'each resolution is audited with the supervisor\u2019s name')
check(read('scripts/test-sql.sh').includes('0124_supervisor_resolves_alerts.sql'), 'the migration is in the SQL test run')
check(read('src/app/api/admin/alerts/route.ts').includes("requireApiSession(['admin', 'supervisor'])")
  && read('src/app/api/admin/alerts/[id]/route.ts').includes("requireApiSession(['admin', 'supervisor'])"), 'both alert routes admit supervisors')
const alerts = read('src/app/admin/alerts/page.tsx')
check(!/canResolve=\{session\.profile\.role === 'admin'\}/.test(alerts), 'the Alerts page lets a supervisor resolve')
const day = read('src/app/admin/attendance/day/page.tsx')
check(day.includes("rpc('supervises_user'") && !day.includes('person.supervisor_id === session.userId'), 'a person\u2019s day uses the team rule, not direct reports only')
check(read('src/app/admin/supervisor-guide/page.tsx').includes('resolve your own team'), 'the supervisor guide says so')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL SUPERVISOR ATTENDANCE CHECKS PASSED')
