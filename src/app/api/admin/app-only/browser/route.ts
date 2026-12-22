import { z } from 'zod'
import { createServerSupabase } from '@/lib/supabase/server'
import { apiError, requireApiSession, dbErrorMessage } from '@/lib/auth'
import { forgetAppOnlyBrowserOk } from '@/lib/app-only-settings'

const schema = z.object({ platform: z.enum(['ios', 'android']), on: z.boolean() })

/**
 * Lets app-only staff on one kind of phone use the browser, or stops it
 * (set_app_only_browser, 0137, which writes the audit log entry). Admins only.
 */
export async function PATCH(request: Request) {
  try {
    await requireApiSession(['admin'])
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return Response.json({ error: 'Choose iPhone or Android, on or off' }, { status: 400 })
    const { platform, on } = parsed.data
    const supabase = await createServerSupabase()
    const { error } = await supabase.rpc('set_app_only_browser', { p_platform: platform, p_on: on })
    if (error) {
      const missing = /set_app_only_browser/.test(error.message) && /function|schema cache/i.test(error.message)
      return Response.json({ error: missing ? 'Run migration 0137 in Supabase first.' : dbErrorMessage(error) }, { status: 400 })
    }
    forgetAppOnlyBrowserOk()
    return Response.json({ ok: true, platform, on })
  } catch (error) {
    return apiError(error)
  }
}
