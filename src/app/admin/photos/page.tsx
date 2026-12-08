import Link from 'next/link'
import { Camera, ImageOff } from 'lucide-react'
import { EmptyState, PageHeader } from '@/components/admin/page-kit'
import { requireSession } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { signSelfies } from '@/lib/export/data'
import { RANGE_CHOICES, recordRange } from '@/lib/photo-record'
import { addDays, cn, formatLagos } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Clock-in photos — Xtend' }

interface Row {
  user_id: string
  staff_name: string
  attendance_date: string
  type: 'opening' | 'closing'
  created_at: string
  thumb_path: string | null
  selfie_path: string | null
  outlet_name: string | null
}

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

  const { data, error } = await supabase
    .from('attendance_detail')
    .select('user_id, staff_name, attendance_date, type, created_at, thumb_path, selfie_path, outlet_name')
    .gte('attendance_date', range.from)
    .lte('attendance_date', range.to)
    .order('created_at')
    .limit(5000)
  const rows = (data ?? []) as Row[]

  const dates: string[] = []
  for (let d = range.to; d >= range.from; d = addDays(d, -1)) dates.push(d)

  const people = new Map<string, { name: string; cells: Map<string, { in?: Row; out?: Row }> }>()
  for (const r of rows) {
    if (needle && !r.staff_name.toLowerCase().includes(needle)) continue
    const person = people.get(r.user_id) ?? { name: r.staff_name, cells: new Map() }
    const cell = person.cells.get(r.attendance_date) ?? {}
    if (r.type === 'opening') cell.in ??= r
    else cell.out = r
    person.cells.set(r.attendance_date, cell)
    people.set(r.user_id, person)
  }
  const list = [...people.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name))
  const signed = await signSelfies(
    supabase,
    list.flatMap(([, p]) => [...p.cells.values()].flatMap((c) => [c.in?.thumb_path ?? c.in?.selfie_path, c.out?.thumb_path ?? c.out?.selfie_path])),
  )
  const href = (n: number) => `/admin/photos?days=${n}${needle ? `&q=${encodeURIComponent(needle)}` : ''}`

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Attendance"
        title="Clock-in photos"
        note={`The clock-in and clock-out selfie of everyone, ${range.from === range.to ? 'today' : `from ${range.from} to ${range.to}`}. Click a name to see that person's whole record and download it. Photos are kept 14 days, then deleted.`}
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
        <EmptyState icon={Camera}>No clock-in photos for these days.</EmptyState>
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
                          <Link href={`/admin/photos/${id}?days=${days}#d${d}`} className="flex gap-1">
                            <Thumb url={signed.get(cell.in?.thumb_path ?? cell.in?.selfie_path ?? '')} at={cell.in?.created_at} label="In" />
                            <Thumb url={signed.get(cell.out?.thumb_path ?? cell.out?.selfie_path ?? '')} at={cell.out?.created_at} label="Out" />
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

function Thumb({ url, at, label }: { url?: string; at?: string; label: string }) {
  return (
    <span className="block w-14 text-center">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`${label} photo`} loading="lazy" className="h-14 w-14 rounded-lg object-cover ring-1 ring-border" />
      ) : (
        <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <ImageOff className="h-4 w-4" aria-label={at ? 'Photo no longer kept' : 'No photo'} />
        </span>
      )}
      <span className="mt-0.5 block text-[0.6875rem] text-muted-foreground">
        {label} {at ? formatLagos(at, false) : '–'}
      </span>
    </span>
  )
}
