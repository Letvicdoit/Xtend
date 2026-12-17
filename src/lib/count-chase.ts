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
