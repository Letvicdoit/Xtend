import { z } from 'zod'
import { apiError, requireApiSession } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { assignSupervisor, assignSupervisorToScope } from '@/lib/teams'

const schema = z.union([
  z.object({
    user_ids: z.array(z.string().guid()).min(1).max(500),
    supervisor_id: z.string().guid().nullable(),
  }),
  // Everyone in a group at once, with no names ticked (2026-12-08).
  z.object({
    scope: z.object({
      role: z.enum(['all', 'merchandiser', 'marketer']),
      outlet_id: z.string().guid().nullable().optional(),
    }),
    supervisor_id: z.string().guid().nullable(),
    /** Also make it a standing rule: people who join later join this team (0123). */
    remember: z.boolean().optional(),
  }),
])

/**
 * Assigns many people to one supervisor at once, or removes them from one:
 * the names ticked, or a whole group (all marketers, all merchandisers,
 * everyone, or everyone at one store). Admins only; audited.
 */
export async function PUT(request: Request) {
  try {
    const session = await requireApiSession(['admin'])
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return Response.json({ error: 'Invalid change' }, { status: 400 })
    const body = parsed.data
    if (!('scope' in body)) return Response.json(await assignSupervisor(session, body.user_ids, body.supervisor_id))
    const result = await assignSupervisorToScope(session, body.scope, body.supervisor_id)
    let rule = false
    if (body.remember && body.supervisor_id) {
      const supabase = await createServerSupabase()
      const { error } = await supabase.rpc('set_team_rule', {
        p_supervisor: body.supervisor_id,
        p_role: body.scope.role,
        p_outlet: body.scope.outlet_id ?? null,
      })
      rule = !error
    }
    return Response.json({ ...result, rule })
  } catch (error) {
    return apiError(error)
  }
}
