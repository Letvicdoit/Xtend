import { createServerSupabase } from '@/lib/supabase/server'
import { apiError, requireApiSession, FIELD_ROLES } from '@/lib/auth'
import { loadLeaveWatch } from '@/lib/leave-watch'

export const dynamic = 'force-dynamic'

/**
 * What the app should watch for the in-app leave alarm (the phone's tracker
 * gets the same from /api/track/device): the open store visit, or the store
 * clocked in at once they may clock out. Read with the person's own session.
 */
export async function GET() {
  try {
    const session = await requireApiSession(FIELD_ROLES)
    const supabase = await createServerSupabase()
    const watch = await loadLeaveWatch(supabase, session.userId).catch(() => null)
    return Response.json({ watch }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return apiError(error)
  }
}
