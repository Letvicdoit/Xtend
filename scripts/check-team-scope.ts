/**
 * Everyone at once to a supervisor, and attendance under each row
 * (2026-12-08).
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-team-scope.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chunk, scopeRoles, scopeWords } from '@/lib/team-scope'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

check(scopeWords({ role: 'marketer' }) === 'all marketers', 'all marketers')
check(scopeWords({ role: 'all' }) === 'everyone', 'everyone')
check(scopeWords({ role: 'merchandiser', outlet_id: 'x' }, 'Justrite Ogba') === 'all merchandisers at Justrite Ogba', 'a store is named')
check(scopeRoles('all').length === 2 && scopeRoles('marketer').join() === 'marketer', 'a scope covers the right roles')
const parts = chunk(Array.from({ length: 1203 }, (_, i) => i), 500)
check(parts.length === 3 && parts[0].length === 500 && parts[2].length === 203, 'a long list goes 500 at a time')
check(chunk([], 500).length === 0, 'nobody is nothing')

const lib = read('src/lib/teams.ts')
check(lib.includes('assignSupervisorToScope') && /role !== 'admin'/.test(lib), 'only an admin assigns a group')
check(lib.includes(".eq('is_active', true)") && lib.includes('id !== supervisorId'), 'active staff only, never the supervisor')
check(lib.includes('staff_outlets') && lib.includes('outlet_id === scope.outlet_id'), 'a store means its own staff and those allocated to it')
const route = read('src/app/api/admin/teams/route.ts')
check(route.includes("requireApiSession(['admin'])") && route.includes('assignSupervisorToScope'), 'the route is admin only and takes a group')
const ui = read('src/components/admin/team-manager.tsx')
check(ui.includes('Everyone at once') && ui.includes('Yes, assign'), 'the page has the group panel with a confirm step')
check(ui.includes('AttendanceStrip') && read('src/components/admin/staff-manager.tsx').includes('AttendanceStrip'), 'attendance shows under each row on Teams and Staff')
check(read('src/lib/attendance-strip.ts').includes('loadAttendance(supabase'), 'the strips are read through the caller’s own session (RLS)')
check(read('src/app/admin/guide/page.tsx').includes('Everyone at once') && read('src/app/admin/supervisor-guide/page.tsx').includes('last 7 days of attendance'), 'both guides explain it')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL TEAM SCOPE CHECKS PASSED')
