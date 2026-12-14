import { z } from 'zod'
import { createServerSupabase } from '@/lib/supabase/server'
import { apiError, requireApiSession, dbErrorMessage } from '@/lib/auth'

// null: back to the server's setting. 0: no limit. Above 0: that many a month.
const schema = z.object({ limit: z.number().int().min(0).max(100_000_000).nullable() })

/** Sets the most Google place requests a month (set_google_monthly_limit, 0128; audited there). */
export async function PATCH(request: Request) {
  try {
    await requireApiSession(['admin'])
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return Response.json({ error: 'Use a whole number, 0 for no limit' }, { status: 400 })
    const supabase = await createServerSupabase()
    const { error } = await supabase.rpc('set_google_monthly_limit', { p_limit: parsed.data.limit })
    if (error) {
      const missing = /set_google_monthly_limit/.test(error.message) && /function|schema cache/i.test(error.message)
      return Response.json({ error: missing ? 'Run migration 0128 in Supabase first.' : dbErrorMessage(error) }, { status: 400 })
    }
    return Response.json({ ok: true, limit: parsed.data.limit })
  } catch (error) {
    return apiError(error)
  }
}
