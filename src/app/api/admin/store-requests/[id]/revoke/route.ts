import { createServerSupabase } from '@/lib/supabase/server'
import { apiError, requireApiSession, dbErrorMessage } from '@/lib/auth'
import { notifyUsers } from '@/lib/notify'

/**
 * Takes back an answer (revoke_store_request, 0127; audited there): an
 * approved request loses its allocation and the store it added when nobody
 * else uses it; either way the request is waiting again. The person is told
 * (an approval taken back, or a declined request reopened).
 */
export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiSession(['admin', 'supervisor'])
    const { id } = await ctx.params
    const supabase = await createServerSupabase()
    const { data: before } = await supabase
      .from('store_requests')
      .select('user_id, name, status')
      .eq('id', id)
      .maybeSingle<{ user_id: string; name: string; status: string }>()
    const { data, error } = await supabase.rpc('revoke_store_request', { p_id: id })
    if (error) return Response.json({ error: dbErrorMessage(error) }, { status: 400 })
    // The person is told either way: an approval taken back, or a declined request reopened.
    if (before) {
      await notifyUsers([before.user_id], {
        title: before.status === 'approved' ? 'Your store was taken back' : 'Your store request is open again',
        body:
          before.status === 'approved'
            ? `${before.name} was taken out of your stores while the office looks at it again.`
            : `The office is looking at ${before.name} again.`,
        url: '/field/store-request',
        senderId: session.userId,
        detail: { kind: 'store_request_revoked', request_id: id },
      })
    }
    return Response.json(data ?? { ok: true })
  } catch (error) {
    return apiError(error)
  }
}
