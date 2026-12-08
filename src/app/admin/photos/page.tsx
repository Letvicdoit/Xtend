import Link from 'next/link'
import { Camera, ImageOff } from 'lucide-react'
import { EmptyState, PageHeader } from '@/components/admin/page-kit'
import { requireSession } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { RANGE_CHOICES, RECORD_EVENT_WORDS, loadTeamPhotos, recordRange, type TeamPhoto } from '@/lib/photo-record'
import { addDays, cn, formatLagos } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Photos — Xtend' }

type Search = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

const SHORT_DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const dayName = (d: string) => `${SHORT_DAY[new Date(`${d}T12:00:00Z`).getUTCDay()]} ${Number(d.slice(8, 10))}`

/**
 * Everyone's clock-in and clock-out photos for the last days (7 by
 * default), a column a day. A name opens that person's whole record.
 */
export default async function PhotosPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireSession(['admin', 'supervisor', 'hr'])
  const q = await searchParams
  const range = recordRange(null, null, one(q.days) || undefined)
  const days = Number(one(q.days)) > 0 ? Math.min(Number(one(q.days)), 31) : 7
  const needle = one(q.q).trim().toLowerCase()
  const supabase = await createServerSupabase()

  let photos: TeamPhoto[] = []
  let error = false
  try {
    photos = await loadTeamPhotos(supabase, range.from, range.to)
  } catch {
    error = true
  }

  const dates: string[] = []
  for (let d = range.to; d >= range.from; d = addDays(d, -1)) dates.push(d)

  const people = new Map<string, { name: string; cells: Map<string, TeamPhoto[]> }>()
  for (const p of photos) {
    if (needle && !p.name.toLowerCase().includes(needle)) continue
    const person = people.get(p.userId) ?? { name: p.name, cells: new Map() }
    ;(person.cells.get(p.date) ?? person.cells.set(p.date, []).get(p.date)!).push(p)
    people.set(p.userId, person)
  }
  for (const person of people.values()) for (const list of person.cells.values()) list.sort((x, y) => Date.parse(x.at) - Date.parse(y.at))
  const list = [...people.entries()].sort((x, y) => x[1].name.localeCompare(y[1].name))
  const href = (n: number) => `/admin/photos?days=${n}${needle ? `&q=${encodeURIComponent(needle)}` : ''}`

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Attendance"
        title="Photos"
        note={`Every clock-in, clock-out, store check-in and store check-out photo, ${range.from === range.to ? 'today' : `from ${range.from} to ${range.to}`}. Click a name to see that person's whole record and download it. Photos are kept 14 days, then deleted.`}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {RANGE_CHOICES.map((n) => (
            <Link
              key={n}
              href={href(n)}
              className={cn(
                'rounded-full border px-3 py-2 font-semibold',
                n === days ? 'border-brand bg-tint text-brand' : 'border-border bg-card',
              )}
            >
              {n === 1 ? 'Today' : `${n} days`}
            </Link>
          ))}
        </div>
        <form method="get" className="flex flex-1 items-center gap-2 sm:max-w-xs">
          <input type="hidden" name="days" value={days} />
          <input
            name="q"
            defaultValue={one(q.q)}
            placeholder="Find by name"
            aria-label="Find by name"
            className="h-11 w-full rounded-xl border border-border bg-card px-3 text-sm"
          />
        </form>
      </div>

      {error && <p className="text-sm text-destructive">The photos could not load. Refresh the page.</p>}

      {list.length === 0 ? (
        <EmptyState icon={Camera}>No photos for these days.</EmptyState>
      ) : (
        <div className="surface overflow-x-auto p-3">
          <table className="min-w-full border-separate border-spacing-y-2 text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-card pr-3 text-left font-semibold text-muted-foreground">Person</th>
                {dates.map((d) => (
                  <th key={d} className="px-1 text-center font-semibold text-muted-foreground">
                    {dayName(d)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map(([id, person]) => (
                <tr key={id}>
                  <td className="sticky left-0 z-10 bg-card pr-3 align-middle">
                    <Link href={`/admin/photos/${id}?days=${days}`} className="text-sm font-bold text-brand hover:underline">
                      {person.name}
                    </Link>
                  </td>
                  {dates.map((d) => {
                    const cell = person.cells.get(d)
                    return (
                      <td key={d} className="px-1 align-top">
                        {cell ? (
                          <Link href={`/admin/photos/${id}?days=${days}#d${d}`} className="flex max-w-[12.5rem] flex-wrap gap-1">
                            {cell.map((p, i) => (
                              <Thumb key={`${p.at}-${i}`} photo={p} />
                            ))}
                          </Link>
                        ) : (
                          <span className="block px-2 text-center text-muted-foreground">–</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

const SHORT: Record<TeamPhoto['event'], string> = { clock_in: 'In', clock_out: 'Out', check_in: 'Store in', check_out: 'Store out' }

function Thumb({ photo }: { photo: TeamPhoto }) {
  return (
    <span className="block w-12 text-center" title={`${RECORD_EVENT_WORDS[photo.event]} ${formatLagos(photo.at, false)}`}>
      {photo.thumbUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo.thumbUrl} alt={`${RECORD_EVENT_WORDS[photo.event]} photo`} loading="lazy" className="h-12 w-12 rounded-lg object-cover ring-1 ring-border" />
      ) : (
        <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <ImageOff className="h-4 w-4" aria-label="Photo no longer kept" />
        </span>
      )}
      <span className="mt-0.5 block text-[0.6875rem] leading-tight text-muted-foreground">
        {SHORT[photo.event]}
        <br />
        {formatLagos(photo.at, false)}
      </span>
    </span>
  )
}
