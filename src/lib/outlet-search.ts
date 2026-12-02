/**
 * Finding shops in a long list (Store allocation): every word typed must
 * appear in the shop's name or address, in any order, ignoring case and
 * accents. Pure, so scripts/check-allocate.ts can test it.
 */
export interface SearchableOutlet {
  id: string
  name: string
  address: string | null
}

function fold(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

/** Letters and numbers only, lower case: "Just Rite - Ogba" and "justriteogba" are the same. */
export function squash(text: string) {
  return fold(text).replace(/[^a-z0-9]+/g, '')
}

/** Two store names that are the same store, whatever the spacing, case, accents or punctuation. */
export function sameName(a: string, b: string) {
  const x = squash(a)
  return x !== '' && x === squash(b)
}

/**
 * A store is found when every word typed is in its name or address (any
 * order), or when what was typed with the spaces taken out is in the name
 * or address with the spaces taken out: "justrite", "just rite" and
 * "Justrite Ogba" all find Justrite Ogba.
 */
export function matchesOutlet(o: { name: string; address: string | null }, query: string): boolean {
  const words = fold(query).split(/[\s,]+/).filter(Boolean)
  if (words.length === 0) return true
  const text = fold(`${o.name} ${o.address ?? ''}`)
  if (words.every((w) => text.includes(w))) return true
  const joined = squash(query)
  const flat = squash(`${o.name} ${o.address ?? ''}`)
  if (joined !== '' && flat.includes(joined)) return true
  // Each typed word, with the spaces taken out of the store, still found: "oba akran" in "ObaAkran".
  return words.every((w) => flat.includes(squash(w)))
}

export function searchOutlets<T extends SearchableOutlet>(outlets: T[], query: string): T[] {
  return outlets.filter((o) => matchesOutlet(o, query))
}

/** The stores already added with this name (the same, ignoring spacing and punctuation). */
export function sameNamed<T extends { id: string; name: string }>(outlets: T[], name: string, exceptId?: string | null): T[] {
  return outlets.filter((o) => o.id !== exceptId && sameName(o.name, name))
}
