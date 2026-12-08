import { z } from 'zod'
import { createServerSupabase } from '@/lib/supabase/server'
import { apiError, requireApiSession, dbErrorMessage } from '@/lib/auth'
import { notifyUsers } from '@/lib/notify'

const schema = z.object({
  approve: z.boolean(),
  note: z.string().trim().max(400).optional(),
  radius: z.number().int().min(25).max(2000).default(150),
})

/**
 * An admin, or the sender's own supervisor (0122), approves or declines a
 * suggested store (decide_store_request, 0121: the store is added and allocated in one step, and audited there).
 * The person who sent it is told.
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiSession(['admin', 'supervisor'])
    const { id } = await ctx.params
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return Response.json({ error: parsed.error.issues[0]?.message ?? 'Check the answer' }, { status: 400 })
    }
    const supabase = await createServerSupabase()
    const { data: req } = await supabase
      .from('store_requests')
      .select('user_id, name')
      .eq('id', id)
      .maybeSingle<{ user_id: string; name: string }>()

    const { data, error } = await supabase.rpc('decide_store_request', {
      p_id: id,
      p_approve: parsed.data.approve,
      p_note: parsed.data.note ?? null,
      p_radius: parsed.data.radius,
    })
    if (error) return Response.json({ error: dbErrorMessage(error) }, { status: 400 })

    if (req) {
      const note = parsed.data.note ? ` ${parsed.data.note}` : ''
      await notifyUsers([req.user_id], {
        title: parsed.data.approve ? 'Your store was approved' : 'Your store was not added',
        body: parsed.data.approve
          ? `${req.name} is now on Xtend and in your stores.${note}`
          : `${req.name} was not added.${note}`,
        url: '/field/store-request',
        senderId: session.userId,
        detail: { kind: 'store_request_answer', request_id: id },
      })
    }
    return Response.json(data ?? { ok: true })
  } catch (error) {
    return apiError(error)
  }
}
