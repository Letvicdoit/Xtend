/**
 * Finding a store ignoring spaces, and never adding the same store twice
 * (2026-12-02).
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-store-duplicates.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { matchesOutlet, sameName, sameNamed, searchOutlets, squash } from '@/lib/outlet-search'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

const shop = { id: '1', name: 'Justrite Ogba', address: '124 Oba Akran Ave, Ogba, Lagos' }
check(matchesOutlet(shop, 'justrite'), 'one word finds it')
check(matchesOutlet(shop, 'just rite'), 'a space inside a word still finds it')
check(matchesOutlet(shop, 'justriteogba'), 'no space between words still finds it')
check(matchesOutlet(shop, 'JUSTRITE   OGBA'), 'capitals and extra spaces do not matter')
check(matchesOutlet(shop, 'ogba justrite'), 'words in any order find it')
check(matchesOutlet(shop, 'obaakran'), 'the address is found with no spaces')
check(!matchesOutlet(shop, 'shoprite'), 'a different store is not found')
check(searchOutlets([shop, { id: '2', name: 'Shoprite Ikeja', address: null }], 'shop rite').length === 1, 'search narrows the list')
check(searchOutlets([shop], '').length === 1, 'an empty search shows everything')

check(squash('Just-Rite, Ogba!') === 'justriteogba', 'squash keeps letters and numbers only')
check(sameName('Justrite Ogba', 'justriteogba') && sameName('Just  Rite - Ogba', 'JUSTRITE OGBA'), 'the same name ignoring spacing and punctuation')
check(!sameName('Justrite Ogba', 'Justrite Ikeja') && !sameName('', ''), 'different or empty names are not the same')
const list = [shop, { id: '2', name: 'Shoprite Ikeja', address: null }]
check(sameNamed(list, 'justrite  ogba').length === 1, 'an existing store is found by name')
check(sameNamed(list, 'Justrite Ogba', '1').length === 0, 'a store is not a duplicate of itself when edited')

const add = read('src/app/api/admin/outlets/route.ts')
check(add.includes('duplicateStoreMessage') && add.includes('status: 409'), 'adding refuses a store already added (Ask Xtend too)')
const edit = read('src/app/api/admin/outlets/[id]/route.ts')
check(edit.includes('duplicateStoreMessage(supabase, parsed.data.name, id)'), 'renaming refuses another store\'s name')
check(read('src/app/api/admin/outlets/import/route.ts').includes('squash('), 'import ignores spacing too')
const ui = read('src/components/admin/outlet-manager.tsx')
check(ui.includes('Edit this store') && ui.includes('sameNamed(outlets, draft.name)'), 'the add form offers the existing store to edit')
check(ui.includes('searchOutlets(outlets, query)'), 'the Outlets search uses the spacing-free search')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL STORE DUPLICATE CHECKS PASSED')
