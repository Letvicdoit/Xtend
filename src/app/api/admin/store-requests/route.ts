import { z } from 'zod'
import { createServerSupabase } from '@/lib/supabase/server'
import { apiError, requireApiSession, dbErrorMessage } from '@/lib/auth'

const schema = z.object({ on: z.boolean() })

/** Switches "staff can suggest a store" on or off (set_store_requests_on, 0121; audited there). */
export async function PATCH(request: Request) {
  try {
    await requireApiSession(['admin'])
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return Response.json({ error: 'Say on or off' }, { status: 400 })
    const supabase = await createServerSupabase()
    const { error } = await supabase.rpc('set_store_requests_on', { p_on: parsed.data.on })
    if (error) {
      const missing = /set_store_requests_on/.test(error.message) && /function|schema cache/i.test(error.message)
      return Response.json({ error: missing ? 'Run migration 0121 in Supabase first.' : dbErrorMessage(error) }, { status: 400 })
    }
    return Response.json({ ok: true, on: parsed.data.on })
  } catch (error) {
    return apiError(error)
  }
}
