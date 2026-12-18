import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarDays, Footprints, LogIn, LogOut, MapPin, Phone, Route, ShieldAlert, Store } from 'lucide-react'
import { EmptyState, PageHeader, Panel } from '@/components/admin/page-kit'
import { AttendanceStrip } from '@/components/admin/attendance-strip'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { requireSession } from '@/lib/auth'
import { loadWeekStrips } from '@/lib/attendance-strip'
import { duration } from '@/lib/movement'
import { createServerSupabase } from '@/lib/supabase/server'
import { addDays, cn, formatLagos, lagosDateString, longDate } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Person — Xtend' }

const DAYS = 30

interface ClockRow {
  attendance_date: string
  type: 'opening' | 'closing'
  created_at: string
  status: 'on_site' | 'off_site' | 'flagged' | null
  outlet_name: string | null
  location_label: string
}

const STATUS_LABEL: Record<string, string> = { on_site: 'At the store', off_site: 'Away from the store', flagged: 'Flagged' }

/**
 * One person (admin, HR or the supervisor of their team, by RLS): who they
 * are, whether they are on shift now, and every clock-in and clock-out of
 * the last 30 days with the times, hours and whether they were at the store.
 */
export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession(['admin', 'supervisor', 'hr'])
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const supabase = await createServerSupabase()

  const { data: person } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role, is_active, supervisor_id, outlet_id')
    .eq('id', id)
    .maybeSingle<{ id: string; full_name: string; phone: string | null; role: string; is_active: boolean; supervisor_id: string | null; outlet_id: string | null }>()
  if (!person) notFound()

  const today = lagosDateString()
  const from = addDays(today, -(DAYS - 1))
  const [{ data: clocks }, strips, outlet, boss] = await Promise.all([
    supabase
      .from('attendance_detail')
      .select('attendance_date, type, created_at, status, outlet_name, location_label')
      .eq('user_id', id)
      .gte('attendance_date', from)
      .lte('attendance_date', today)
      .order('created_at')
      .returns<ClockRow[]>(),
    loadWeekStrips(supabase),
    person.outlet_id
      ? supabase.from('outlets').select('name').eq('id', person.outlet_id).maybeSingle<{ name: string }>()
      : Promise.resolve({ data: null }),
    person.supervisor_id
      ? supabase.from('profiles').select('full_name').eq('id', person.supervisor_id).maybeSingle<{ full_name: string }>()
      : Promise.resolve({ data: null }),
  ])

  const byDay = new Map<string, { in?: ClockRow; out?: ClockRow }>()
  for (const c of clocks ?? []) {
    const d = byDay.get(c.attendance_date) ?? {}
    if (c.type === 'opening') d.in = c
    else d.out = c
    byDay.set(c.attendance_date, d)
  }
  const days = [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
  const now = byDay.get(today)
  const state = now?.in ? (now.out ? `Clocked out at ${formatLagos(now.out.created_at, false)}` : `On shift since ${formatLagos(now.in.created_at, false)}`) : 'Not clocked in today'
  const last = days.find(([, d]) => d.in)
  const worked = days.filter(([, d]) => d.in && d.out).length

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Staff"
        title={person.full_name}
        note={[person.role, outlet.data?.name, boss.data ? `Reports to ${boss.data.full_name}` : null, person.is_active ? null : 'Switched off'].filter(Boolean).join(' · ')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/attendance/day?person=${id}&date=${today}`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              <CalendarDays className="h-4 w-4" /> Today
            </Link>
            <Link href={`/admin/tracking?person=${id}&date=${today}`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              <Route className="h-4 w-4" /> Movement
            </Link>
            <Link href={`/admin/visits?user_id=${id}`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              <Store className="h-4 w-4" /> Store visits
            </Link>
            <Link href={`/admin/integrity?user_id=${id}`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              <ShieldAlert className="h-4 w-4" /> Integrity
            </Link>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="surface p-4">
          <p className="text-xs text-muted-foreground">Today</p>
          <p className="mt-1 text-lg font-bold">{state}</p>
          {person.phone && (
            <a href={`tel:${person.phone}`} className="mt-1 inline-flex items-center gap-1.5 text-sm text-brand">
              <Phone className="h-3.5 w-3.5" /> {person.phone}
            </a>
          )}
        </div>
        <div className="surface p-4">
          <p className="text-xs text-muted-foreground">Last clock-in</p>
          <p className="mt-1 text-lg font-bold">{last?.[1].in ? `${longDate(last[0])}, ${formatLagos(last[1].in.created_at, false)}` : `None in ${DAYS} days`}</p>
        </div>
        <div className="surface p-4">
          <p className="text-xs text-muted-foreground">Days worked, last {DAYS}</p>
          <p className="mt-1 text-lg font-bold">{worked}</p>
        </div>
      </div>

      {strips[id] && (
        <Panel icon={Footprints} title="Last 7 days">
          <AttendanceStrip personId={id} days={strips[id]} />
        </Panel>
      )}

      <Panel icon={LogIn} title="Clock-ins and clock-outs" note={`The last ${DAYS} days, newest first. Tap a day for photos, stores and the map.`}>
        {days.length === 0 ? (
          <EmptyState icon={MapPin}>No clock-ins in the last {DAYS} days.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Day</th>
                  <th className="py-2 pr-3 font-medium">In</th>
                  <th className="py-2 pr-3 font-medium">Out</th>
                  <th className="py-2 pr-3 font-medium">Hours</th>
                  <th className="py-2 font-medium">Where</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {days.map(([date, d]) => {
                  const mins = d.in && d.out ? (Date.parse(d.out.created_at) - Date.parse(d.in.created_at)) / 60000 : null
                  return (
                    <tr key={date}>
                      <td className="py-2 pr-3">
                        <Link href={`/admin/attendance/day?person=${id}&date=${date}`} className="font-semibold text-brand hover:underline">
                          {longDate(date)}
                        </Link>
                      </td>
                      <td className="py-2 pr-3">
                        <span className="inline-flex items-center gap-1"><LogIn className="h-3.5 w-3.5 text-muted-foreground" />{d.in ? formatLagos(d.in.created_at, false) : '—'}</span>
                      </td>
                      <td className="py-2 pr-3">
                        <span className="inline-flex items-center gap-1"><LogOut className="h-3.5 w-3.5 text-muted-foreground" />{d.out ? formatLagos(d.out.created_at, false) : date === today && d.in ? 'on shift' : '—'}</span>
                      </td>
                      <td className="py-2 pr-3">{mins != null ? duration(mins) : '—'}</td>
                      <td className="py-2">
                        {d.in?.status && (
                          <Badge variant={d.in.status === 'on_site' ? 'success' : 'destructive'}>{STATUS_LABEL[d.in.status] ?? d.in.status}</Badge>
                        )}{' '}
                        <span className="text-xs text-muted-foreground">{d.in?.outlet_name ?? ''}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
