import Link from 'next/link'
import { ClipboardList, Footprints, MapPin, Route } from 'lucide-react'
import { CountChase } from '@/components/admin/count-chase'
import { EmptyState, FilterPanel, PageHeader, Panel } from '@/components/admin/page-kit'
import { Alert } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { requireSession } from '@/lib/auth'
import { countChase } from '@/lib/count-chase'
import { duration, journey, summarise, type StopLeg } from '@/lib/movement'
import { fetchTrails } from '@/lib/movement-server'
import { createServerSupabase } from '@/lib/supabase/server'
import { addDays, cn, formatLagos, lagosDateString, longDate, metres } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Day summary — Xtend' }

/** The most people summarised at once (each is one movement lookup). */
const MAX_PEOPLE = 60

interface PersonDay {
  id: string
  name: string
  role: string
  stops: StopLeg[]
  storeNames: string[]
  distanceM: number
  firstAt: string | null
  lastAt: string | null
  clockedOut: boolean
  travelMinutes: number
  silentMinutes: number
  jumps: number
}

export default async function SummaryPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireSession(['admin', 'supervisor'])
  const search = await searchParams
  const today = lagosDateString()
  const date = /^\d{4}-\d{2}-\d{2}$/.test(search.date ?? '') && search.date! <= today ? search.date! : today
  const supabase = await createServerSupabase()

  // Everyone who clocked in that day (RLS keeps a supervisor to their team).
  const { data: clockIns } = await supabase
    .from('attendance')
    .select('user_id')
    .eq('attendance_date', date)
    .eq('type', 'clock_in')
  const ids = [...new Set((clockIns ?? []).map((r) => (r as { user_id: string }).user_id))]
  const shown = ids.slice(0, MAX_PEOPLE)

  const [{ data: people }, chase] = await Promise.all([
    shown.length
      ? supabase.from('profiles').select('id, full_name, role').in('id', shown)
      : Promise.resolve({ data: [] as { id: string; full_name: string; role: string }[] }),
    countChase(supabase),
  ])
  const nameOf = new Map((people ?? []).map((p) => [p.id as string, p as { id: string; full_name: string; role: string }]))

  let problem: string | null = null
  const days: PersonDay[] = []
  await Promise.all(
    shown.map(async (id) => {
      const { trails, error } = await fetchTrails(supabase, id, [date])
      if (error) {
        problem = error
        return
      }
      const trail = trails[0]
      if (!trail) return
      const summary = summarise(trail)
      const trip = journey(trail)
      const p = nameOf.get(id)
      days.push({
        id,
        name: p?.full_name ?? 'Unknown',
        role: p?.role ?? '',
        stops: trip.legs.filter((l): l is StopLeg => l.kind === 'stop'),
        storeNames: trip.stores,
        distanceM: summary.distanceM,
        firstAt: summary.clockedIn ?? summary.firstAt,
        lastAt: summary.clockedOut ?? summary.lastAt,
        clockedOut: Boolean(summary.clockedOut),
        travelMinutes: trip.totals.movingMinutes,
        silentMinutes: trip.totals.silentMinutes,
        jumps: trip.jumps.length,
      })
    }),
  )
  days.sort((a, b) => a.name.localeCompare(b.name))

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Attendance"
        title="Day summary"
        note="Where each person went on a day: the places they stayed, how far they travelled and when nothing was heard."
      />

      <CountChase rows={chase} />

      <FilterPanel note={longDate(date)}>
        <form className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="date">Day</Label>
            <Input id="date" name="date" type="date" max={today} defaultValue={date} className="w-44" />
          </div>
          <Button type="submit" variant="outline">
            Show
          </Button>
          <Link href={`/admin/summary?date=${addDays(date, -1)}`} className={cn(buttonVariants({ variant: 'ghost' }))}>
            Day before
          </Link>
          {date < today && (
            <Link href={`/admin/summary?date=${addDays(date, 1)}`} className={cn(buttonVariants({ variant: 'ghost' }))}>
              Day after
            </Link>
          )}
        </form>
      </FilterPanel>

      {problem && <Alert variant="destructive">{problem}</Alert>}

      {days.length === 0 ? (
        <EmptyState icon={Footprints}>Nobody clocked in on {longDate(date)}.</EmptyState>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {days.map((d) => (
            <Panel
              key={d.id}
              icon={Route}
              title={d.name}
              note={`${d.firstAt ? formatLagos(d.firstAt, false) : '—'} to ${d.clockedOut && d.lastAt ? formatLagos(d.lastAt, false) : 'still on shift or not clocked out'}`}
              aside={
                <Link
                  href={`/admin/tracking?person=${d.id}&date=${date}`}
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                >
                  Full journey
                </Link>
              }
            >
              <dl className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-muted/50 p-2">
                  <dt className="text-muted-foreground">Travelled</dt>
                  <dd className="text-sm font-bold">{metres(d.distanceM)}</dd>
                </div>
                <div className="rounded-xl bg-muted/50 p-2">
                  <dt className="text-muted-foreground">On the move</dt>
                  <dd className="text-sm font-bold">{duration(d.travelMinutes)}</dd>
                </div>
                <div className="rounded-xl bg-muted/50 p-2">
                  <dt className="text-muted-foreground">Not heard from</dt>
                  <dd className={cn('text-sm font-bold', d.silentMinutes >= 60 && 'text-warning')}>{duration(d.silentMinutes)}</dd>
                </div>
              </dl>
              {d.stops.length ? (
                <ol className="space-y-1.5 text-sm">
                  {d.stops.map((s, i) => (
                    <li key={i} className="flex items-start justify-between gap-2">
                      <span className="flex min-w-0 items-start gap-1.5">
                        <MapPin className={cn('mt-0.5 h-4 w-4 shrink-0', s.inStore ? 'text-brand' : 'text-muted-foreground')} />
                        <span className="min-w-0 truncate">
                          {s.name}
                          {!s.inStore && <span className="text-xs text-muted-foreground"> (not a store)</span>}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatLagos(s.from, false)} · {duration(s.minutes)}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">No stops were recorded.</p>
              )}
              {d.jumps > 0 && (
                <p className="flex items-center gap-1.5 text-xs text-warning">
                  <ClipboardList className="h-3.5 w-3.5" />
                  {d.jumps} position jump{d.jumps === 1 ? '' : 's'} too fast to be real. Open the full journey.
                </p>
              )}
            </Panel>
          ))}
        </div>
      )}
      {ids.length > MAX_PEOPLE && (
        <p className="text-xs text-muted-foreground">
          Showing {MAX_PEOPLE} of {ids.length} people. Pick a team to see the rest.
        </p>
      )}
    </div>
  )
}
