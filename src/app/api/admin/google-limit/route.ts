import { z } from 'zod'
import { createServerSupabase } from '@/lib/supabase/server'
import { apiError, requireApiSession, dbErrorMessage } from '@/lib/auth'

// A whole number from 0 (no limit) to 10,000,000, or null (the server's setting).
const schema = z.object({ limit: z.number().int().min(0).max(10_000_000).nullable() })

/** The most paid Google Maps requests a month, set on Places (set_google_monthly_limit, 0128; audited there). */
export async function PATCH(request: Request) {
  try {
    await requireApiSession(['admin'])
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return Response.json({ error: 'Give the limit as a whole number from 0 to 10,000,000 (0 for no limit)' }, { status: 400 })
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
