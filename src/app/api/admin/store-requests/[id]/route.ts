import { z } from 'zod'
import { createServerSupabase } from '@/lib/supabase/server'
import { apiError, requireApiSession, dbErrorMessage } from '@/lib/auth'
import { notifyUsers } from '@/lib/notify'
import { address, thingName } from '@/lib/fields'
import { placeFromMapLink } from '@/lib/map-place'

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

const editSchema = z.object({
  name: thingName(160, 'store name'),
  address: address.refine((v) => (v ?? '').trim().length >= 3, 'Type the store\u2019s address'),
  /** A new Google Maps link replaces the pin; left out, the pin stays. */
  link: z.string().trim().max(2000).optional(),
})

/**
 * Edits a waiting request: its name, address and, from a new Google Maps
 * link, its pin (edit_store_request, 0127: an admin or the sender's
 * supervisor; audited there). The request is then marked unchecked by Google.
 */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiSession(['admin', 'supervisor'])
    const { id } = await ctx.params
    const parsed = editSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return Response.json({ error: parsed.error.issues[0]?.message ?? 'Check the form' }, { status: 400 })
    }
    const supabase = await createServerSupabase()
    const { data: current } = await supabase.from('store_requests').select('lat, lng, user_id').eq('id', id).maybeSingle<{ lat: number; lng: number; user_id: string }>()
    if (!current) return Response.json({ error: 'That request no longer exists' }, { status: 404 })
    let point = { lat: current.lat, lng: current.lng }
    if (parsed.data.link) {
      const found = await placeFromMapLink(parsed.data.link)
      if (!found.point) {
        return Response.json({ error: 'No position in that link. In Google Maps, open the store and press Share, then paste the link here.' }, { status: 422 })
      }
      point = found.point
    }
    const { error } = await supabase.rpc('edit_store_request', {
      p_id: id,
      p_name: parsed.data.name,
      p_address: parsed.data.address ?? '',
      p_lat: point.lat,
      p_lng: point.lng,
    })
    if (error) return Response.json({ error: dbErrorMessage(error) }, { status: 400 })
    // The person is told the office changed their request.
    await notifyUsers([current.user_id], {
      title: 'Your store request was updated',
      body: `The office updated the details of ${parsed.data.name}. It is still waiting for an answer.`,
      url: '/field/store-request',
      senderId: session.userId,
      detail: { kind: 'store_request_edited', request_id: id },
    })
    return Response.json({ ok: true })
  } catch (error) {
    return apiError(error)
  }
}

/** Deletes the record of a request. A store it added stays (delete_store_request, 0127; audited there). */
export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireApiSession(['admin', 'supervisor'])
    const { id } = await ctx.params
    const supabase = await createServerSupabase()
    const { data: before } = await supabase.from('store_requests').select('user_id, name').eq('id', id).maybeSingle<{ user_id: string; name: string }>()
    const { error } = await supabase.rpc('delete_store_request', { p_id: id })
    if (error) return Response.json({ error: dbErrorMessage(error) }, { status: 400 })
    // The person is told their request was removed.
    if (before) {
      await notifyUsers([before.user_id], {
        title: 'Your store request was removed',
        body: `The office removed your request for ${before.name}.`,
        url: '/field/store-request',
        senderId: session.userId,
        detail: { kind: 'store_request_deleted', request_id: id },
      })
    }
    return Response.json({ ok: true })
  } catch (error) {
    return apiError(error)
  }
}
