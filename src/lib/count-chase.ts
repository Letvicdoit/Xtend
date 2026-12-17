import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

export interface ChaseRow {
  user_id: string
  full_name: string
  counted: boolean
  last_count_on: string | null
  asked_due: string | null
  flagged: boolean
  why: string | null
}

/** Merchandisers and whether they sent a store count this month (0133). Empty before the migration. */
export async function countChase(supabase: SupabaseClient): Promise<ChaseRow[]> {
  const { data, error } = await supabase.rpc('count_chase')
  if (error || !data) return []
  return data as ChaseRow[]
}

/** At the few moments that matter in a month (0135): tells each admin, and each supervisor about their own team, who has not sent a store count. */
export async function sendCountChaseNotices(admin: SupabaseClient) {
  const { data, error } = await admin.rpc('count_chase_notice_due')
  if (error) throw new Error(error.message)
  const due = (data ?? []) as { recipient_id: string; flagged_count: number; names: string[] }[]
  if (!due.length) return { notified: 0 }

  // Store counts are monthly: only at the opening of month-end counting, on
  // the last day, and the day after an asked count passes its date (0135).
  const { data: stage } = await admin.rpc('count_chase_stage')
  if (!stage) return { notified: 0 }
  const { data: claimed, error: claimError } = await admin.rpc('claim_count_chase_notice', { p_key: stage as string })
  if (claimError) throw new Error(claimError.message)
  if (!claimed) return { notified: 0 }

  const { notifyUsers } = await import('@/lib/notify')
  for (const d of due) {
    const shown = d.names.slice(0, 4).join(', ')
    const more = d.names.length > 4 ? ` and ${d.names.length - 4} more` : ''
    await notifyUsers([d.recipient_id], {
      title: d.flagged_count === 1 ? '1 merchandiser has not counted' : `${d.flagged_count} merchandisers have not counted`,
      body: `${shown}${more}. Open Stock count to ask them to send their store count.`,
      url: '/admin/store-counts',
      detail: { kind: 'count_chase', system: true },
    })
  }
  return { notified: due.length }
}
