/**
 * A suggested store is vetted by Google Maps before it can be sent
 * (2026-12-10, migration 0126).
 *   npx tsx --tsconfig tsconfig.scripts.json scripts/check-store-request-google.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { AGREE_WITHIN_M, vetRefusal, vetStoreRequest, type GoogleStoreAnswer } from '@/lib/store-check'

let failed = 0
function check(ok: boolean, label: string, got?: unknown) {
  if (ok) console.log(`ok  : ${label}`)
  else {
    failed++
    console.log(`FAIL: ${label}`, got ?? '')
  }
}
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

const spot = { lat: 6.6, lng: 3.34 }
const answer: GoogleStoreAnswer = {
  places: { ...spot, name: 'Justrite Ogba', address: '124 Oba Akran Ave, Ogba, Lagos' },
  geocode: { lat: 6.6004, lng: 3.3402, type: 'ROOFTOP', address: '124 Oba Akran Ave, Ogba' },
}
const ok = vetStoreRequest(answer, '124 Oba Akran Ave', { lat: 6.6001, lng: 3.3401 })
check(ok.ok && ok.name === 'Justrite Ogba' && ok.distance_m < 50, 'a link at the place Google puts the store passes', ok)
const far = vetStoreRequest(answer, '124 Oba Akran Ave', { lat: 6.65, lng: 3.34 })
check(!far.ok && far.reason === 'far' && (far.distance_m ?? 0) > AGREE_WITHIN_M, 'a link to another place is refused as far', far)
const none = vetStoreRequest({ places: null, geocode: { lat: 6.6, lng: 3.3, type: 'APPROXIMATE', address: 'Ogba' } }, 'Ogba', spot)
check(!none.ok && none.reason === 'no_match', 'a store Google cannot find is refused', none)
const split = vetStoreRequest({ places: { ...spot, name: 'X', address: 'a' }, geocode: { lat: 6.7, lng: 3.5, type: 'ROOFTOP', address: 'b' } }, 'b', spot)
check(!split.ok && split.reason === 'no_match', 'Places and Geocoding disagreeing is not confirmed', split)
check(!vetStoreRequest(answer, '', spot).ok, 'no address is never confirmed')
check(/Google Maps could not confirm a store called Shoprite/.test(vetRefusal({ ok: false, reason: 'no_match', distance_m: null }, 'Shoprite')), 'the refusal says what to check')
check(/about 480 m/.test(vetRefusal({ ok: false, reason: 'far', distance_m: 480 }, 'Shoprite')), 'and how far the link was')

const sql = read('supabase/migrations/0126_store_requests_google.sql')
check(/submit_store_request_vetted[\s\S]*to service_role/.test(sql) && /revoke all on function public\.submit_store_request\(text, text, text, double precision, double precision\) from public, anon, authenticated/.test(sql), 'a phone can only send a store through the vetted route')
check(/google_status in \('confirmed', 'unchecked'\)/.test(sql), 'what Google said is kept: confirmed or unchecked')
check(read('scripts/test-sql.sh').includes('0126_store_requests_google.sql'), 'the migration is in the SQL test run')
const route = read('src/app/api/store-requests/route.ts')
check(route.includes('askGoogleAboutStore(') && route.includes('vetStoreRequest(') && route.includes('status: 422'), 'the server asks Google and refuses a store it cannot confirm')
check(route.includes("rpc('submit_store_request_vetted'") && route.includes('createAdminSupabase()'), 'the request is saved by the server, not the phone')
check(route.includes("rpc('submit_store_request', {"), 'before migration 0126 the earlier way in still works')
check(read('src/components/admin/store-requests-panel.tsx').includes('Confirmed on Google Maps') && read('src/components/admin/store-requests-panel.tsx').includes('could not be asked'), 'the admin sees whether Google confirmed it')
check(read('src/components/admin/store-requests-panel.tsx').includes('GOOGLE_MAPS_API_KEY') && read('src/components/admin/store-requests-panel.tsx').includes('migration 0126'), 'the warning says which cause: no key, APIs not enabled, the limit, or 0126 not run')
check(read('src/app/api/store-requests/route.ts').includes('Google Maps was not asked'), 'and the reason is logged for System → Problems')
check(read('src/components/field/store-request-form.tsx').includes('checks the store on Google Maps'), 'the form says it is checked on Google Maps')
check(read('src/app/admin/guide/page.tsx').includes('vetted by Google Maps'), 'the admin guide explains it')

if (failed) {
  console.log(`\n${failed} check(s) failed`)
  process.exit(1)
}
console.log('\nALL STORE REQUEST GOOGLE CHECKS PASSED')
