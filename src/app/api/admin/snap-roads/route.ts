import { z } from 'zod'
import { apiError, requireApiSession } from '@/lib/auth'
import { allowAttempt } from '@/lib/rate-limit'
import { HOUR_MS } from '@/lib/usage-limits'

const SNAPS_PER_HOUR = 60

const schema = z.object({
  points: z
    .array(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }))
    .min(2)
    .max(100),
})

/**
 * Cleans one stretch of a trail (at most 100 points) with Google's Roads API
 * (Snap to Roads), so a jittery GPS line follows the road. Admin and
 * supervisor only; the server key GOOGLE_MAPS_API_KEY must have Roads API
 * enabled. Nothing is stored: the raw points stay as recorded.
 */
export async function POST(request: Request) {
  try {
    const session = await requireApiSession(['admin', 'supervisor'])
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return Response.json({ error: 'Send 2 to 100 points' }, { status: 400 })

    const key = process.env.GOOGLE_MAPS_API_KEY
    if (!key) return Response.json({ error: 'Roads are not set up' }, { status: 503 })
    if (!(await allowAttempt(`snap:${session.profile.id}`, SNAPS_PER_HOUR, HOUR_MS))) {
      return Response.json({ error: 'Too many road requests this hour' }, { status: 429 })
    }

    const path = parsed.data.points.map((p) => `${p.lat},${p.lng}`).join('|')
    const res = await fetch(
      `https://roads.googleapis.com/v1/snapToRoads?interpolate=true&path=${encodeURIComponent(path)}&key=${encodeURIComponent(key)}`,
      { signal: AbortSignal.timeout(8000), cache: 'no-store' },
    )
    if (!res.ok) return Response.json({ error: 'Google could not follow the roads' }, { status: 502 })
    const body = (await res.json()) as { snappedPoints?: { location: { latitude: number; longitude: number } }[] }
    const line = (body.snappedPoints ?? []).map((s) => [s.location.latitude, s.location.longitude])
    return Response.json({ line })
  } catch (e) {
    return apiError(e)
  }
}
