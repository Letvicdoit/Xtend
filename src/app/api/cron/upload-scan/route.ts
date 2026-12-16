import { createAdminSupabase } from '@/lib/supabase/admin'
import { cronAuthorized } from '@/lib/cron'
import { logError } from '@/lib/log'
import { scanNewUploads } from '@/lib/upload-scan-server'

export const maxDuration = 60

/**
 * Every 5 minutes (0132): opens each new uploaded file and removes any that
 * is not what it says, is damaged, or carries a program or script.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const supabase = createAdminSupabase()
  try {
    const result = await scanNewUploads(supabase)
    try {
      await supabase.rpc('record_job_run', { p_job: 'upload-scan', p_ok: true, p_result: { ...result, ran_at: new Date().toISOString() }, p_error: null })
    } catch {}
    return Response.json({ ...result, ran_at: new Date().toISOString() })
  } catch (error) {
    logError('job.step_failed', error, { job: 'upload_scan' }, 'job')
    try {
      await supabase.rpc('record_job_run', { p_job: 'upload-scan', p_ok: false, p_result: {}, p_error: error instanceof Error ? error.message : String(error) })
    } catch {}
    return Response.json({ error: 'Scan failed. See the server log.' }, { status: 500 })
  }
}
