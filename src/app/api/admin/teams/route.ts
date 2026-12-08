import { z } from 'zod'
import { apiError, requireApiSession } from '@/lib/auth'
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
    const result =
      'scope' in body
        ? await assignSupervisorToScope(session, body.scope, body.supervisor_id)
        : await assignSupervisor(session, body.user_ids, body.supervisor_id)
    return Response.json(result)
  } catch (error) {
    return apiError(error)
  }
}
