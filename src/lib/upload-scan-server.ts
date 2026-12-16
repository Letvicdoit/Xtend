import type { SupabaseClient } from '@supabase/supabase-js'
import { BUCKET_LIMITS, inspectUpload } from '@/lib/upload-scan'
import { logProblem } from '@/lib/log'

/**
 * Looks at every new uploaded file (0132). A file that is not what it says,
 * is damaged, or carries a program or script is removed from storage, and
 * the office hears about it through System → Problems and the audit log.
 * Nobody sees the file in the meantime unless they open it in a few minutes.
 */
export async function scanNewUploads(supabase: SupabaseClient, limit = 60) {
  const { data, error } = await supabase.rpc('uploads_to_scan', { p_limit: limit })
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as { bucket: string; name: string; mimetype: string | null; size_bytes: number | null }[]
  const out = { looked_at: rows.length, clean: 0, rejected: 0, unreadable: 0 }

  for (const row of rows) {
    const cap = BUCKET_LIMITS[row.bucket] ?? 10 * 1024 * 1024
    let verdict: { ok: boolean; kind: string | null; reason: string | null }
    let size = row.size_bytes ?? 0

    if (row.size_bytes != null && row.size_bytes > cap) {
      verdict = { ok: false, kind: null, reason: 'The file is bigger than allowed' }
    } else {
      const { data: blob, error: downloadError } = await supabase.storage.from(row.bucket).download(row.name)
      if (downloadError || !blob) {
        // Gone already, or storage is busy: try again next run.
        out.unreadable += 1
        continue
      }
      const bytes = new Uint8Array(await blob.arrayBuffer())
      size = bytes.length
      const result = inspectUpload({ bucket: row.bucket, name: row.name, claimedType: row.mimetype ?? '', bytes })
      verdict = { ok: result.ok, kind: result.kind ?? null, reason: result.reason ?? null }
    }

    if (!verdict.ok) {
      const { error: removeError } = await supabase.storage.from(row.bucket).remove([row.name])
      if (removeError) {
        logProblem('upload.remove_failed', removeError.message, { bucket: row.bucket })
        out.unreadable += 1
        continue
      }
      logProblem('upload.rejected', `${row.bucket}: ${verdict.reason}`, { bucket: row.bucket, name: row.name })
      out.rejected += 1
    } else {
      out.clean += 1
    }
    await supabase.rpc('record_upload_scan', {
      p_bucket: row.bucket,
      p_name: row.name,
      p_verdict: verdict.ok ? 'clean' : 'rejected',
      p_kind: verdict.kind,
      p_reason: verdict.reason,
      p_size: size,
    })
  }
  return out
}
