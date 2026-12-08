import 'server-only'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { createServerSupabase } from '@/lib/supabase/server'
import { ApiError, dbErrorMessage, type Session } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { chunk, scopeRoles, type TeamScope } from '@/lib/team-scope'

/**
 * Puts field staff on a supervisor's team, or takes them off it
 * (supervisorId null). Admins only: a reporting line is what gives a
 * supervisor sight of somebody. The database trigger still refuses anyone
 * who is not a supervisor or an admin as the supervisor.
 */
export async function assignSupervisor(
  session: Session,
  userIds: string[],
  supervisorId: string | null,
) {
  if (session.profile.role !== 'admin') {
    throw new ApiError("Only an admin can change who somebody reports to.", 403)
  }
  const ids = [...new Set(userIds)]
  if (!ids.length) return { updated: 0 }
  if (supervisorId && ids.includes(supervisorId)) {
    throw new ApiError('Somebody cannot supervise themselves.', 400)
  }

  const admin = createAdminSupabase()
  const { data: people, error: readError } = await admin
    .from('profiles')
    .select('id, role')
    .in('id', ids)
  if (readError) throw new ApiError(dbErrorMessage(readError, 'Those people could not be read. Try again.'), 400)
  const found = people ?? []
  if (found.length !== ids.length) throw new ApiError('One of those people does not exist.', 400)
  if (found.some((p) => p.role !== 'merchandiser' && p.role !== 'marketer')) {
    throw new ApiError('Only merchandisers and marketers are put on a supervisor’s team.', 400)
  }

  const { error } = await admin.from('profiles').update({ supervisor_id: supervisorId }).in('id', ids)
  if (error) throw new ApiError(dbErrorMessage(error, 'The team could not be changed. Try again.'), 400)

  const supabase = await createServerSupabase()
  await audit(supabase, 'staff.assign_supervisor', 'profiles', null, {
    user_ids: ids,
    supervisor_id: supervisorId,
    count: ids.length,
  })
  return { updated: ids.length }
}

/**
 * Puts everyone in a group on a supervisor's team in one step: all
 * marketers, all merchandisers, everyone in every store, or everyone at one
 * store (their own store or one they are allocated to). Only active field
 * staff; never the supervisor themselves. People who join later are not
 * included: run it again, or put them on the team on Staff.
 */
export async function assignSupervisorToScope(session: Session, scope: TeamScope, supervisorId: string | null) {
  if (session.profile.role !== 'admin') {
    throw new ApiError("Only an admin can change who somebody reports to.", 403)
  }
  const admin = createAdminSupabase()
  const { data: people, error } = await admin
    .from('profiles')
    .select('id, outlet_id')
    .in('role', scopeRoles(scope.role))
    .eq('is_active', true)
  if (error) throw new ApiError(dbErrorMessage(error, 'Those people could not be read. Try again.'), 400)

  let ids = (people ?? []).map((p) => p.id as string)
  if (scope.outlet_id) {
    const { data: allocated, error: allocError } = await admin
      .from('staff_outlets')
      .select('user_id')
      .eq('outlet_id', scope.outlet_id)
    if (allocError) throw new ApiError(dbErrorMessage(allocError, 'That store could not be read. Try again.'), 400)
    const here = new Set((allocated ?? []).map((a) => a.user_id as string))
    ids = (people ?? []).filter((p) => p.outlet_id === scope.outlet_id || here.has(p.id as string)).map((p) => p.id as string)
  }
  ids = ids.filter((id) => id !== supervisorId)
  let updated = 0
  for (const part of chunk(ids, 500)) {
    updated += (await assignSupervisor(session, part, supervisorId)).updated
  }
  return { updated }
}
