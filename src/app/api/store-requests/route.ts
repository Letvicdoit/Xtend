import { z } from 'zod'
import { createServerSupabase } from '@/lib/supabase/server'
import { apiError, requireApiSession, FIELD_ROLES, dbErrorMessage } from '@/lib/auth'
import { address, thingName } from '@/lib/fields'
import { allowAttempt } from '@/lib/rate-limit'
import { GEOCODE_LOOKUPS_PER_HOUR, HOUR_MS } from '@/lib/usage-limits'
import { placeFromMapLink } from '@/lib/map-place'
import { askGoogleAboutStore } from '@/lib/geocode'
import { vetRefusal, vetStoreRequest } from '@/lib/store-check'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { logProblem } from '@/lib/log'
import { notifyUsers, notifyWatchers } from '@/lib/notify'

export const maxDuration = 30

const schema = z.object({
  link: z.string().trim().max(2000).optional(),
  // "I am at the store": the phone's own position, instead of a link.
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  name: thingName(160, 'store name'),
  address: address.refine((v) => (v ?? '').trim().length >= 3, 'Type the store’s address'),
}).refine((v) => (v.lat != null && v.lng != null) || (v.link ?? '').length >= 3, {
  message: 'Paste the store’s Google Maps link, or tap I am at the store',
  path: ['link'],
})

/**
 * A merchandiser or marketer suggests a store: its Google Maps link, name
 * and address. The position is read from the link here; the admin approves
 * or declines it on Store requests (decide_store_request, migration 0121),
 * and an approved store is allocated to the person who sent it. Google Maps vets it first. The admins
 * and the person's supervisor are told.
 */
export async function POST(request: Request) {
  try {
    const session = await requireApiSession(FIELD_ROLES)
    if (!(await allowAttempt(`store-request:${session.userId}`, GEOCODE_LOOKUPS_PER_HOUR, HOUR_MS))) {
      return Response.json({ error: 'Too many tries in the last hour. Try again a little later.' }, { status: 429 })
    }
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return Response.json({ error: parsed.error.issues[0]?.message ?? 'Check the form' }, { status: 400 })
    }
    const { name } = parsed.data
    const here = parsed.data.lat != null && parsed.data.lng != null ? { lat: parsed.data.lat, lng: parsed.data.lng } : null
    const link = here ? `https://www.google.com/maps?q=${here.lat},${here.lng}` : (parsed.data.link ?? '')
    const supabase = await createServerSupabase()

    const { data: enabled } = await supabase.rpc('store_requests_enabled')
    if (enabled === false) {
      return Response.json({ error: 'Adding a store is switched off right now.' }, { status: 403 })
    }

    const found = here ? { point: here, short: false } : await placeFromMapLink(link)
    if (!found.point) {
      return Response.json(
        {
          error: found.short
            ? 'Could not open that shared link. In Google Maps, open the store, then copy the link from the address bar.'
            : 'No position in that link. In Google Maps, open the store and press Share, then paste the link here.',
        },
        { status: 422 },
      )
    }

    // Vetted by Google Maps before it can be sent (0126): Google must know a store with this
    // name and address, and the pin in the link must be where Google puts it. If Google cannot
    // be asked (no key, or the month's limit), the request still goes, marked unchecked, and
    // the office is told on Store requests to check the pin themselves.
    let status: 'confirmed' | 'unchecked' = 'unchecked'
    let google: Record<string, unknown> | null = null
    try {
      const answer = await askGoogleAboutStore(name, parsed.data.address ?? '')
      if (answer) {
        const vet = vetStoreRequest(answer, parsed.data.address ?? '', found.point)
        if (!vet.ok) return Response.json({ error: vetRefusal(vet, name), google: vet.reason }, { status: 422 })
        status = 'confirmed'
        google = { name: vet.name, address: vet.address, lat: vet.lat, lng: vet.lng, distance_m: vet.distance_m }
      }
    } catch (error) {
      logProblem('store request Google check failed', error)
    }

    // The database takes it only from here (service role): a phone cannot skip the check.
    let { data: id, error } = await createAdminSupabase().rpc('submit_store_request_vetted', {
      p_user: session.userId,
      p_name: name,
      p_address: parsed.data.address ?? '',
      p_link: link,
      p_lat: found.point.lat,
      p_lng: found.point.lng,
      p_google_status: status,
      p_google: google,
    })
    // Before migration 0126 the vetted way in does not exist: the earlier one still works.
    if (error && (error.code === 'PGRST202' || error.code === '42883')) {
      status = 'unchecked'
      ;({ data: id, error } = await supabase.rpc('submit_store_request', {
        p_name: name,
        p_address: parsed.data.address ?? '',
        p_link: link,
        p_lat: found.point.lat,
        p_lng: found.point.lng,
      }))
    }
    if (error || !id) return Response.json({ error: dbErrorMessage(error) }, { status: 400 })

    // The office may have let stores approve themselves (0131). Missing (not run) or off: it waits.
    let auto: { approved?: boolean; already_added?: boolean } = {}
    try {
      const { data } = await createAdminSupabase().rpc('auto_approve_store_request', { p_id: id })
      auto = (data ?? {}) as typeof auto
    } catch (error) {
      logProblem('store request auto approval failed', error)
    }
    if (auto.approved) {
      await notifyUsers([session.userId], {
        title: 'Your store was approved',
        body: `${name} is now on Xtend and in your stores.`,
        url: '/field/store-request',
        detail: { kind: 'store_request_answer', request_id: id, automatic: true },
      })
      await notifyWatchers({
        subjectId: session.userId,
        title: `${name} was added automatically`,
        body: `${session.profile.full_name} suggested it and Xtend approved it, as you have set. Open Store requests to see it.`,
        url: '/admin/store-requests',
        detail: { kind: 'store_request_auto', request_id: id },
      })
      return Response.json({ id, checked_by_google: status === 'confirmed', approved: true }, { status: 201 })
    }

    await notifyWatchers({
      subjectId: session.userId,
      title: `${session.profile.full_name} suggested a store`,
      body: `${name}. ${status === 'confirmed' ? 'Confirmed on Google Maps.' : 'Google Maps could not be asked: check the pin.'} Open Store requests to approve or decline it.`,
      url: '/admin/store-requests',
      detail: { kind: 'store_request', request_id: id },
    })

    return Response.json({ id, checked_by_google: status === 'confirmed' }, { status: 201 })
  } catch (error) {
    return apiError(error)
  }
}
