import { sameNamed } from '@/lib/outlet-search'

interface Reader {
  from: (table: 'outlets') => { select: (cols: string) => PromiseLike<{ data: unknown }> }
}

/**
 * A store with this name already added (ignoring spacing, case and
 * punctuation), so the office edits that one instead of adding another.
 * Returns the message, or null when the name is free.
 */
export async function duplicateStoreMessage(supabase: Reader, name: string, exceptId?: string | null): Promise<string | null> {
  const { data } = await supabase.from('outlets').select('id, name, address')
  const same = sameNamed((data ?? []) as { id: string; name: string; address: string | null }[], name, exceptId)
  if (same.length === 0) return null
  const first = same[0]
  return `"${first.name}" is already added${first.address ? ` (${first.address})` : ''}. Search for it on Outlets and edit it to set its location, rather than adding it again.`
}
