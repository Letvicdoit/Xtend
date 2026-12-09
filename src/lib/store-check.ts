import { haversineMetres } from '@/lib/geo'

/**
 * Checking a store with Google before saying "off site" (migration 0114).
 * Pure, so scripts/check-store-google.ts can exercise it.
 *
 * Google is asked twice: Places for the store's name with its address (it
 * pins the shop), and Geocoding for the address alone. The answer counts
 * only when the two agree, so a branch of the same chain on another street
 * never passes for this one. A store with no address is never confirmed.
 */

export interface GooglePoint {
  lat: number
  lng: number
}

export interface GoogleStoreAnswer {
  places: (GooglePoint & { name: string | null; address: string | null }) | null
  geocode: (GooglePoint & { type: string | null; address: string | null }) | null
}

/** How far apart Places and Geocoding may be and still agree. */
export const AGREE_WITHIN_M = 300

/** Where the store is, when Google is sure; null when it is not. */
export function googleAgrees(answer: GoogleStoreAnswer, address: string | null | undefined): GooglePoint | null {
  if (!address?.trim()) return null
  const { places, geocode } = answer
  if (places && geocode) {
    return haversineMetres(places.lat, places.lng, geocode.lat, geocode.lng) <= AGREE_WITHIN_M
      ? { lat: places.lat, lng: places.lng }
      : null
  }
  // No shop found, but the address pinned to the building itself.
  if (!places && geocode?.type === 'ROOFTOP') return { lat: geocode.lat, lng: geocode.lng }
  return null
}

/** Looked up again after this long, or when the name or address changes. */
export const RECHECK_DAYS = 90
/** An answer that did not confirm the store is asked again after a week. */
export const RETRY_UNCONFIRMED_DAYS = 7

export function needsLookup(
  saved: { name_used: string; address_used: string; confirmed: boolean; looked_up_at: string } | null,
  store: { name: string; address: string | null },
  now = Date.now(),
): boolean {
  if (!saved) return true
  if (saved.name_used !== store.name || saved.address_used !== (store.address ?? '').trim()) return true
  const age = now - Date.parse(saved.looked_up_at)
  return age > (saved.confirmed ? RECHECK_DAYS : RETRY_UNCONFIRMED_DAYS) * 86_400_000
}

/**
 * Vetting a store a member of staff suggests (2026-12-10): Google Maps must
 * know a store with that name and address (the two Google answers agree,
 * `googleAgrees`), and the pin in the link they sent must be where Google
 * puts it, within AGREE_WITHIN_M. A link to some other place, or a name
 * and address Google cannot find, is refused with the reason. Pure.
 */
export type StoreVet =
  | { ok: true; name: string | null; address: string | null; lat: number; lng: number; distance_m: number }
  | { ok: false; reason: 'no_match' | 'far'; distance_m: number | null }

export function vetStoreRequest(answer: GoogleStoreAnswer, address: string, pin: GooglePoint): StoreVet {
  const spot = googleAgrees(answer, address)
  if (!spot) return { ok: false, reason: 'no_match', distance_m: null }
  const distance = haversineMetres(pin.lat, pin.lng, spot.lat, spot.lng)
  if (distance > AGREE_WITHIN_M) return { ok: false, reason: 'far', distance_m: Math.round(distance) }
  return {
    ok: true,
    name: answer.places?.name ?? null,
    address: answer.places?.address ?? answer.geocode?.address ?? null,
    lat: spot.lat,
    lng: spot.lng,
    distance_m: Math.round(distance),
  }
}

/** What the person is told when Google Maps does not vouch for their store. */
export function vetRefusal(vet: Extract<StoreVet, { ok: false }>, name: string): string {
  return vet.reason === 'far'
    ? `The link you sent points about ${vet.distance_m} m from where Google Maps puts ${name} at that address. Open the store itself in Google Maps, press Share, and send that link.`
    : `Google Maps could not confirm a store called ${name} at that address. Check the name and the address (as Google Maps shows them), then send the link of the store itself.`
}
