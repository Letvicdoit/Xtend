import { z } from 'zod'
import { createServerSupabase } from '@/lib/supabase/server'
import { apiError, requireApiSession, dbErrorMessage } from '@/lib/auth'

const add = z.object({
  supervisor_id: z.string().guid(),
  role: z.enum(['all', 'merchandiser', 'marketer']),
  outlet_id: z.string().guid().nullable().optional(),
})
const remove = z.object({ id: z.string().guid() })

function missing(error: { message: string }) {
  return /team_rule/.test(error.message) && /function|schema cache/i.test(error.message)
}

/**
 * A standing rule: new marketers, new merchandisers or everyone who joins
 * (in all stores or at one) report to this supervisor by themselves
 * (set_team_rule, migration 0123; admins only, audited there).
 */
export async function POST(request: Request) {
  try {
    await requireApiSession(['admin'])
    const parsed = add.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return Response.json({ error: 'Invalid rule' }, { status: 400 })
    const supabase = await createServerSupabase()
    const { data, error } = await supabase.rpc('set_team_rule', {
      p_supervisor: parsed.data.supervisor_id,
      p_role: parsed.data.role,
      p_outlet: parsed.data.outlet_id ?? null,
    })
    if (error) {
      return Response.json({ error: missing(error) ? 'Run migration 0123 in Supabase first.' : dbErrorMessage(error) }, { status: 400 })
    }
    return Response.json({ id: data }, { status: 201 })
  } catch (error) {
    return apiError(error)
  }
}

/** Takes a rule away. People already on the team stay. */
export async function DELETE(request: Request) {
  try {
    await requireApiSession(['admin'])
    const parsed = remove.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return Response.json({ error: 'Invalid rule' }, { status: 400 })
    const supabase = await createServerSupabase()
    const { error } = await supabase.rpc('remove_team_rule', { p_id: parsed.data.id })
    if (error) return Response.json({ error: dbErrorMessage(error) }, { status: 400 })
    return Response.json({ ok: true })
  } catch (error) {
    return apiError(error)
  }
}
