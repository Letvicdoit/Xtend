import Link from 'next/link'
import { Footprints, MapPin, MapPinOff, Navigation, PhoneOff, Radio, Users, WifiOff } from 'lucide-react'
import { EmptyState, PageHeader, Panel, StatCard, StatGrid, TabLinks } from '@/components/admin/page-kit'
import { AutoRefresh } from '@/components/admin/movement-map'
import { MonitorMap, type MonitorPin } from '@/components/admin/monitor-map'
import { buttonVariants } from '@/components/ui/button'
import { requireSession } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { cn, formatLagos, lagosDateString } from '@/lib/utils'
import { MONITOR_STATES, WINDOW_CHOICES, ago, blockClass, blockTitle, stateLabel, windowFrom, type Block, type MonitorRow } from '@/lib/monitor'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Live monitor — Xtend' }

interface Search {
  state?: string
  window?: string
}

const BADGE: Record<string, string> = {
  moving: 'bg-tint text-brand',
  still: 'bg-muted text-foreground',
  silent: 'bg-warning/15 text-warning',
  location_off: 'bg-destructive/10 text-destructive',
}

export default async function MonitorPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireSession(['admin', 'supervisor'])
  const search = await searchParams
  const minutes = windowFrom(search.window)
  const filter = MONITOR_STATES.includes(search.state as (typeof MONITOR_STATES)[number]) ? search.state! : 'all'
  const supabase = await createServerSupabase()

  const [{ data: nowRows, error: nowError }, { data: slotRows }] = await Promise.all([
    supabase.rpc('monitor_now', { p_window_minutes: minutes }),
    supabase.rpc('monitor_slots'),
  ])
  const rows = (nowRows ?? []) as MonitorRow[]
  const blocks = new Map<string, Block[]>()
  for (const b of (slotRows ?? []) as Block[]) {
    const list = blocks.get(b.user_id) ?? []
    list.push(b)
    blocks.set(b.user_id, list)
  }

  const count = (s: string) => rows.filter((r) => r.state === s).length
  const atStore = rows.filter((r) => r.at_store && r.state !== 'location_off').length
  const dataOff = rows.filter((r) => r.data_off).length
  const shown = filter === 'all' ? rows : rows.filter((r) => r.state === filter)
  const pins: MonitorPin[] = shown
    .filter((r) => r.last_lat != null && r.last_lng != null)
    .map((r) => ({
      user_id: r.user_id,
      name: r.full_name,
      state: r.state,
      lat: r.last_lat as number,
      lng: r.last_lng as number,
      heard: r.last_heard_at,
      place: r.place,
      store: r.at_store,
    }))
  const href = (state: string, window = minutes) =>
    `/admin/monitor?${new URLSearchParams({ ...(state === 'all' ? {} : { state }), ...(window === 15 ? {} : { window: String(window) }) }).toString()}`

  return (
    <div className="space-y-6">
      <AutoRefresh seconds={60} />

      <PageHeader
        eyebrow="Live"
        title="Monitor"
        note={`Everyone on shift now, judged on the last ${minutes} minutes. It refreshes by itself every minute. Updated ${formatLagos(new Date(), false)}.`}
        actions={
          <Link href="/admin/tracking" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            Movement and trails
          </Link>
        }
      />

      {nowError && (
        <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          The monitor could not load. Try again in a moment.
        </p>
      )}

      <StatGrid className="lg:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={Users} label="On shift" value={String(rows.length)} href={href('all')} />
        <StatCard icon={MapPin} label="At a store" value={String(atStore)} tone="good" />
        <StatCard icon={Navigation} label="On the move" value={String(count('moving'))} href={href('moving')} />
        <StatCard icon={Footprints} label="Still, away" value={String(rows.filter((r) => r.state === 'still' && !r.at_store).length)} tone="muted" href={href('still')} />
        <StatCard icon={PhoneOff} label="Not heard" value={String(count('silent'))} tone={count('silent') ? 'warn' : 'good'} href={href('silent')} note="Phone off, no data or app closed" />
        <StatCard icon={MapPinOff} label="Location off" value={String(count('location_off'))} tone={count('location_off') ? 'bad' : 'good'} href={href('location_off')} note={dataOff ? `${dataOff} with data off` : undefined} />
      </StatGrid>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabLinks
          tabs={[
            { href: href('all'), label: `Everyone (${rows.length})`, active: filter === 'all' },
            ...MONITOR_STATES.map((s) => ({ href: href(s), label: `${stateLabel(s)} (${count(s)})`, active: filter === s })),
          ]}
        />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          Judge on the last
          {WINDOW_CHOICES.map((w) => (
            <Link
              key={w}
              href={href(filter, w)}
              className={cn(
                'rounded-full border px-3 py-1.5 font-semibold',
                w === minutes ? 'border-brand bg-tint text-brand' : 'border-border bg-card text-foreground',
              )}
            >
              {w} min
            </Link>
          ))}
        </div>
      </div>

      {pins.length > 0 && (
        <Panel icon={MapPin} title="Live map" note={`Where each person was last heard. ${pins.length} of ${shown.length} on the map; it moves by itself every minute.`}>
          <MonitorMap pins={pins} />
        </Panel>
      )}

      {rows.length === 0 ? (
        <EmptyState icon={Radio}>Nobody is clocked in right now.</EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState icon={Radio}>Nobody is {stateLabel(filter).toLowerCase()} right now.</EmptyState>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {shown.map((r) => (
            <li key={r.user_id} className="surface min-w-0 space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-bold">{r.full_name}</p>
                  <p className="text-xs capitalize text-muted-foreground">
                    {r.role}
                    {r.home_outlet ? ` · ${r.home_outlet}` : ''} · in at {formatLagos(r.clocked_in_at, false)}
                  </p>
                </div>
                <span className={cn('rounded-full px-3 py-1 text-sm font-bold', BADGE[r.state])}>{stateLabel(r.state)}</span>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Where</dt>
                <dd className="font-semibold">{r.at_store ?? r.place ?? 'Away from any store'}</dd>
                <dt className="text-muted-foreground">Last heard</dt>
                <dd className="font-semibold">{ago(r.minutes_since_heard)}</dd>
                <dt className="text-muted-foreground">Data</dt>
                <dd className={cn('font-semibold', r.data_off && 'text-warning')}>
                  {r.data_off ? 'Off' : r.connection ? 'On' : 'Not known'}
                  {r.queued > 0 ? ` · ${r.queued} waiting` : ''}
                </dd>
                <dt className="text-muted-foreground">Battery</dt>
                <dd className={cn('font-semibold', r.battery_pct != null && r.battery_pct <= 15 && !r.charging && 'text-destructive')}>
                  {r.battery_pct == null ? 'Not known' : `${r.battery_pct}%${r.charging ? ' · charging' : ''}`}
                </dd>
              </dl>

              {r.hint && (
                <p className="flex items-start gap-2 rounded-xl bg-warning/10 px-3 py-2 text-sm font-semibold text-warning">
                  <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
                  {r.hint}
                </p>
              )}

              {(blocks.get(r.user_id)?.length ?? 0) > 0 && (
                <div>
                  <p className="mb-1 text-xs font-semibold text-muted-foreground">Today, 15 minutes at a time</p>
                  <div className="flex flex-wrap gap-0.5" role="img" aria-label={`${r.full_name}'s day in 15-minute blocks`}>
                    {blocks.get(r.user_id)!.map((b) => (
                      <span key={b.slot_start} title={blockTitle(b)} className={cn('h-5 w-3 rounded-sm', blockClass(b))} />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Link href={`/admin/follow/${r.user_id}`} className={buttonVariants({ size: 'sm' })}>
                  Follow live
                </Link>
                <Link href={`/admin/tracking?person=${r.user_id}&date=${lagosDateString()}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                  Today&rsquo;s trail
                </Link>
                {r.phone && (
                  <a href={`tel:${r.phone}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                    Call
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Panel icon={Radio} title="How to read this" note="Each block is 15 minutes of the day">
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {(['store', 'moving', 'still', 'silent', 'off'] as const).map((k) => (
            <span key={k} className="inline-flex items-center gap-2">
              <span className={cn('h-4 w-4 rounded-sm', blockClass({ state: k === 'store' ? 'still' : k, at_store: k === 'store' ? 'x' : null }))} />
              {{ store: 'At a store', moving: 'On the move', still: 'Still, away', silent: 'Not heard', off: 'Location off' }[k]}
            </span>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          &ldquo;Not heard&rdquo; means nothing came from the phone for the whole window: it is off, has no data, or the app was closed.
          &ldquo;Data off&rdquo; means uploads are waiting on the phone, or it said it had no network. Someone is &ldquo;on the move&rdquo;
          when their positions in the window spread 150 metres or more.
        </p>
      </Panel>
    </div>
  )
}
