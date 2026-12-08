import { requireSession } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { TeamManager, type TeamMember, type TeamRule, type TeamSupervisor } from '@/components/admin/team-manager'
import type { Profile } from '@/lib/types'
import { loadWeekStrips } from '@/lib/attendance-strip'
import { roleLabel, type StaffRole } from '@/lib/staff-roles'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Teams — Xtend' }

export default async function TeamsPage() {
  await requireSession(['admin'])
  const supabase = await createServerSupabase()

  const [{ data: staff }, { data: supervisors }, { data: outlets }, { data: roles }, { data: ruleRows }] = await Promise.all([
    supabase.rpc('my_staff'),
    supabase.rpc('available_supervisors'),
    supabase.from('outlets').select('id, name').eq('is_active', true).order('name'),
    supabase.from('staff_roles').select('id, name, base_role, is_active'),
    // Standing rules (0123); empty before that migration is run.
    supabase.from('supervisor_team_rules').select('id, supervisor_id, role, outlet_id').order('created_at'),
  ])
  const strips = await loadWeekStrips(supabase)
  const roleById = new Map(((roles ?? []) as StaffRole[]).map((r) => [r.id, r]))

  const outletName = new Map(((outlets ?? []) as { id: string; name: string }[]).map((o) => [o.id, o.name]))
  const members: TeamMember[] = ((staff ?? []) as Profile[])
    .filter((p) => p.is_active && (p.role === 'merchandiser' || p.role === 'marketer'))
    .map((p) => ({
      id: p.id,
      full_name: p.full_name,
      role: p.role as TeamMember['role'],
      role_label: roleLabel(p, roleById),
      store: p.outlet_id ? (outletName.get(p.outlet_id) ?? null) : null,
      store_id: p.outlet_id ?? null,
      supervisor_id: p.supervisor_id ?? null,
    }))

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Teams</h1>
        <p className="text-sm text-muted-foreground">
          Put merchandisers and marketers on a supervisor&apos;s team. A supervisor sees their
          team&apos;s attendance, reports and counts, and manages their accounts. Use Everyone at once
          for all marketers, all merchandisers or a whole store, or tick people below. Each
          person shows their last 7 days of attendance.
        </p>
      </div>
      <TeamManager
        members={members}
        supervisors={(supervisors ?? []) as TeamSupervisor[]}
        stores={((outlets ?? []) as { id: string; name: string }[]).map((o) => ({ id: o.id, name: o.name }))}
        strips={strips}
        rules={(ruleRows ?? []) as TeamRule[]}
      />
    </div>
  )
}
