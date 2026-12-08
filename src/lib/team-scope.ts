/**
 * "Everyone at once" for a supervisor's team (2026-12-08): all marketers,
 * all merchandisers, everyone in every store, or everyone at one store,
 * without ticking names. Pure, so scripts/check-team-scope.ts can test it.
 */
export type ScopeRole = 'all' | 'merchandiser' | 'marketer'

export interface TeamScope {
  role: ScopeRole
  /** Only people at this store (their own store, or one they are allocated to). */
  outlet_id?: string | null
}

const ROLE_WORDS: Record<ScopeRole, string> = {
  all: 'everyone',
  merchandiser: 'all merchandisers',
  marketer: 'all marketers',
}

/** "all marketers", "everyone at Justrite Ogba", "all merchandisers at …". */
export function scopeWords(scope: TeamScope, storeName?: string | null): string {
  const base = ROLE_WORDS[scope.role]
  return scope.outlet_id ? `${base} at ${storeName ?? 'that store'}` : base
}

/** The roles a scope covers. */
export function scopeRoles(role: ScopeRole): ('merchandiser' | 'marketer')[] {
  return role === 'all' ? ['merchandiser', 'marketer'] : [role]
}

/** Splits a list into parts of at most `size` (the route takes 500 at a time). */
export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
