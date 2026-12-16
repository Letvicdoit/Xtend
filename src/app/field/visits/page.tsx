import Link from 'next/link'
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Store } from 'lucide-react'
import { FIELD_ROLES, requireSession } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { SectionHeader } from '@/components/field/screen'
import { TaskRow } from '@/components/field/task-row'
import { Card, CardContent } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import { buttonVariants } from '@/components/ui/button'
import { duration } from '@/lib/movement'
import { byMonth, byStore, monthName, neighbours, parsePeriod, periodOptions, visitStore, type MyVisit } from '@/lib/visit-history'
import { formatLagos, lagosDateString, longDate } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'My store visits — Xtend' }

/** The stores a marketer visited in a month or a year, kept for good, with an optional report to download. */
export default async function MyVisitsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const session = await requireSession(FIELD_ROLES)
  const { m } = await searchParams
  const supabase = await createServerSupabase()
  const today = lagosDateString()
  const period = parsePeriod(m, today)
  const near = neighbours(period, today)

  const { data, error } = await supabase
    .from('store_visit_detail')
    .select('id, visit_date, store_label, outlet_name, arrived_at, departed_at, minutes')
    .eq('user_id', session.userId)
    .gte('visit_date', period.from)
    .lte('visit_date', period.to)
    .order('visit_date', { ascending: false })
    .order('arrived_at', { ascending: false })
    .limit(2000)
  const visits = (data ?? []) as MyVisit[]
  const stores = byStore(visits)
  const minutes = visits.filter((v) => v.departed_at).reduce((n, v) => n + Math.max(0, v.minutes), 0)
  const days = [...new Set(visits.map((v) => v.visit_date))]

  return (
    <div className="space-y-5">
      <header className="safe-top flex items-center justify-between">
        <Link href="/field/account" aria-label="Back" className="flex h-10 w-10 items-center justify-center rounded-2xl bg-card shadow-soft">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <span className="text-sm font-semibold text-muted-foreground">My store visits</span>
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-tint text-brand">
          <Store className="h-5 w-5" />
        </span>
      </header>

      <div className="flex items-center justify-between gap-2">
        {near.prev ? (
          <Link href={`/field/visits?m=${near.prev}`} aria-label="Earlier" className="flex h-10 w-10 items-center justify-center rounded-2xl bg-card shadow-soft">
            <ChevronLeft className="h-5 w-5" />
          </Link>
        ) : (
          <span className="h-10 w-10" />
        )}
        <h1 className="text-center text-[1.5rem] font-extrabold tracking-tight">{period.label}</h1>
        {near.next ? (
          <Link href={`/field/visits?m=${near.next}`} aria-label="Later" className="flex h-10 w-10 items-center justify-center rounded-2xl bg-card shadow-soft">
            <ChevronRight className="h-5 w-5" />
          </Link>
        ) : (
          <span className="h-10 w-10" />
        )}
      </div>

      <form method="get" className="flex gap-2">
        <Select name="m" defaultValue={period.key} aria-label="Choose a month or year" className="h-11 flex-1">
          {periodOptions(today).map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </Select>
        <button type="submit" className={buttonVariants({ size: 'sm', className: 'h-11' })}>
          Show
        </button>
      </form>

      {error && <p className="text-sm text-destructive">Your visits could not load. Try again.</p>}

      <div className="grid grid-cols-3 gap-3">
        <div className="stat">
          <p className="stat-label">Visits</p>
          <p className="stat-value">{visits.length}</p>
        </div>
        <div className="stat">
          <p className="stat-label">Stores</p>
          <p className="stat-value">{stores.length}</p>
        </div>
        <div className="stat">
          <p className="stat-label">In stores</p>
          <p className="stat-value text-[1.25rem]">{minutes ? duration(minutes) : '—'}</p>
        </div>
      </div>

      {visits.length === 0 ? (
        <Card>
          <CardContent className="pt-5 text-sm text-muted-foreground">No store visits in {period.label}.</CardContent>
        </Card>
      ) : (
        <>
          <section className="space-y-3">
            <SectionHeader title="Stores you visited" />
            {stores.map((s) => (
              <TaskRow
                key={s.store}
                icon={<Store className="h-5 w-5" />}
                title={s.store}
                meta={`${s.visits} visit${s.visits === 1 ? '' : 's'}${s.minutes ? ` · ${duration(s.minutes)}` : ''} · last ${longDate(s.lastDate)}`}
              />
            ))}
          </section>

          {period.kind === 'year' ? (
            <section className="space-y-3">
              <SectionHeader title="Month by month" />
              {byMonth(visits).map(([month, n]) => (
                <Link key={month} href={`/field/visits?m=${month}`} className="block">
                  <TaskRow
                    icon={<Store className="h-5 w-5" />}
                    title={`${monthName(Number(month.slice(5, 7)))} ${month.slice(0, 4)}`}
                    meta={`${n} visit${n === 1 ? '' : 's'}`}
                    trailing={<span className="text-xs font-semibold text-brand">Open</span>}
                  />
                </Link>
              ))}
            </section>
          ) : (
            <section className="space-y-3">
              <SectionHeader title={`Day by day (${days.length} day${days.length === 1 ? '' : 's'})`} />
              {visits.map((v) => (
                <TaskRow
                  key={v.id}
                  icon={<Store className="h-5 w-5" />}
                  title={visitStore(v)}
                  meta={`${longDate(v.visit_date)} · ${formatLagos(v.arrived_at, false)}${v.departed_at ? ` to ${formatLagos(v.departed_at, false)} · ${duration(v.minutes)}` : ' · not checked out'}`}
                />
              ))}
            </section>
          )}

          <section className="space-y-2">
            <SectionHeader title="Want a report? (optional)" />
            <p className="text-xs text-muted-foreground">
              A file of the stores you visited in {period.label}. You do not have to download it: your visits stay here.
            </p>
            <div className="flex flex-wrap gap-2">
              {(['pdf', 'xlsx', 'csv'] as const).map((f) => (
                <a
                  key={f}
                  href={`/api/field/visits-report/${f}?m=${period.key}`}
                  className={buttonVariants({ size: 'sm', variant: 'outline', className: 'h-10 gap-1.5' })}
                >
                  <Download className="h-4 w-4" />
                  {{ pdf: 'PDF', xlsx: 'Excel', csv: 'CSV' }[f]}
                </a>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
