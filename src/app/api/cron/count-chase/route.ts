import { createAdminSupabase } from '@/lib/supabase/admin'
import { cronAuthorized } from '@/lib/cron'
import { logError } from '@/lib/log'
import { sendCountChaseNotices } from '@/lib/count-chase'

export const maxDuration = 60

/**
 * Checked each morning (0134, monthly since 0135): admins and supervisors are told
 * which merchandisers have not sent a store count, only when month-end
 * counting opens, on the last day of the month, and the day after an asked
 * count passes its date.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const supabase = createAdminSupabase()
  try {
    const result = await sendCountChaseNotices(supabase)
    try {
      await supabase.rpc('record_job_run', { p_job: 'count-chase', p_ok: true, p_result: { ...result, ran_at: new Date().toISOString() }, p_error: null })
    } catch {}
    return Response.json({ ...result, ran_at: new Date().toISOString() })
  } catch (error) {
    logError('job.step_failed', error, { job: 'count_chase' }, 'job')
    try {
      await supabase.rpc('record_job_run', { p_job: 'count-chase', p_ok: false, p_result: {}, p_error: error instanceof Error ? error.message : String(error) })
    } catch {}
    return Response.json({ error: 'Count reminder failed. See the server log.' }, { status: 500 })
  }
}
