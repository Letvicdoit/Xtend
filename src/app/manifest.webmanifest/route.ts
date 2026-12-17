import { appManifest } from '@/lib/app-icons'

// Built per request: the icons change with the date (app-icons.ts).
export const dynamic = 'force-dynamic'

export function GET() {
  return new Response(JSON.stringify(appManifest()), {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
