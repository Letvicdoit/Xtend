import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Download, ImageOff } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { PrintButton } from '@/components/admin/print-button'
import { requireSession } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { REPORT_RANGES, RECORD_EVENT_WORDS, rangeLabel, loadPhotoRecord, loadRecordReports, recordRange, reportParts } from '@/lib/photo-record'
import { cn, formatLagos, longDate, metres } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Photo record — Xtend' }

type Search = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

const PLACE: Record<string, { text: string; good: boolean }> = {
  on_site: { text: 'At the store', good: true },
  off_site: { text: 'Away from the store', good: false },
  flagged: { text: 'Location too rough', good: false },
}

/**
 * One person's whole record of photos: every clock-in, clock-out, store
 * check-in and check-out between two days, by day, with where and when.
 * It can be downloaded (the photos and the list) or printed.
 */
export default async function PhotoRecordPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Search>
}) {
  await requireSession(['admin', 'supervisor', 'hr'])
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const q = await searchParams
  const range = recordRange(one(q.from) || null, one(q.to) || null, one(q.days) || undefined)
  const supabase = await createServerSupabase()

  const { data: person } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role, is_active, outlet_id')
    .eq('id', id)
    .maybeSingle<{ id: string; full_name: string; phone: string | null; role: string; is_active: boolean; outlet_id: string | null }>()
  if (!person) notFound()

  let days: Awaited<ReturnType<typeof loadPhotoRecord>> = []
  let failed = false
  const reports = await loadRecordReports(supabase, id, range.from, range.to)
  try {
    days = await loadPhotoRecord(supabase, id, range.from, range.to)
  } catch {
    failed = true
  }
  // A day with only a written report still shows.
  const dates = [...new Set([...days.map((d) => d.date), ...reports.map((r) => r.date)])].sort((a, b) => (a < b ? 1 : -1))
  const total = days.reduce((n, d) => n + d.photos.length, 0)
  const exportHref = `/api/admin/export/photos/${id}?from=${range.from}&to=${range.to}`
  const pdfHref = `${exportHref}&format=pdf`
  const span = (Date.parse(range.to) - Date.parse(range.from)) / 86_400_000 + 1

  return (
    <div className="space-y-5">
      <Link href="/admin/photos" className="text-xs font-semibold text-brand hover:underline print:hidden">
        ← All photos
      </Link>

      <header className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-extrabold">{person.full_name}</h1>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="outline" className="capitalize">
              {person.role}
            </Badge>
            {!person.is_active && <Badge variant="destructive">Inactive</Badge>}
            <span>
              {longDate(range.from)} to {longDate(range.to)} · {total} {total === 1 ? 'photo' : 'photos'}
              {reports.length > 0 && ` · ${reports.length} written ${reports.length === 1 ? 'report' : 'reports'}`}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <a href={pdfHref} className={cn(buttonVariants(), 'h-11')}>
            <Download className="h-4 w-4" />
            Download report (PDF)
          </a>
          <a href={exportHref} className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>
            <Download className="h-4 w-4" />
            Photos and lists (ZIP)
          </a>
          <PrintButton />
        </div>
      </header>

      <form method="get" className="flex flex-wrap items-center gap-2 text-sm print:hidden">
        {REPORT_RANGES.map((n) => (
          <Link
            key={n}
            href={`/admin/photos/${id}?days=${n}`}
            className={cn(
              'rounded-full border px-3 py-2 font-semibold',
              n === span ? 'border-brand bg-tint text-brand' : 'border-border bg-card',
            )}
          >
            {rangeLabel(n)}
          </Link>
        ))}
        <span className="px-1 text-muted-foreground">or from</span>
        <input type="date" name="from" defaultValue={range.from} max={range.to} className="h-11 rounded-xl border border-border bg-card px-3" />
        <span className="text-muted-foreground">to</span>
        <input type="date" name="to" defaultValue={range.to} className="h-11 rounded-xl border border-border bg-card px-3" />
        <button type="submit" className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>
          Show
        </button>
      </form>
      <p className="text-xs text-muted-foreground print:hidden">
        Pick the length of the report: today, 1 week, 2, 3 or 4 weeks (the days up to today), or choose your own dates (31 days at most). The PDF and the ZIP cover the days shown. Photos are kept 14 days and then deleted, so older days show the record without the picture.
      </p>

      {failed && <p className="text-sm text-destructive">The record could not load. Refresh the page.</p>}

      {!failed && dates.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No clock-ins, clock-outs, store visits or reports in these days.
        </p>
      )}

      {dates.map((date) => {
        const day = days.find((d) => d.date === date) ?? { date, photos: [] }
        return (
        <section key={day.date} id={`d${day.date}`} className="surface scroll-mt-4 space-y-3 break-inside-avoid p-4">
          <h2 className="flex flex-wrap items-baseline justify-between gap-2 text-base font-bold">
            {longDate(day.date)}
            <Link href={`/admin/attendance/day?person=${id}&date=${day.date}`} className="text-xs font-semibold text-brand print:hidden">
              Open the day
            </Link>
          </h2>
          {reports
            .filter((r) => r.date === day.date)
            .map((r, i) => (
              <div key={i} className="space-y-1 rounded-xl bg-muted/60 p-3 text-sm">
                <p className="font-semibold">Daily report · {r.label}</p>
                {reportParts(r).map((part) => (
                  <p key={part.label} className="whitespace-pre-line">
                    <span className="font-semibold">{part.label}:</span> {part.text}
                  </p>
                ))}
              </div>
            ))}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {day.photos.map((p, i) => (
              <li key={`${p.at}-${p.event}-${i}`} className="min-w-0 space-y-1.5">
                {p.url ? (
                  <a href={p.url} target="_blank" rel="noreferrer" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.thumbUrl ?? p.url} alt={`${RECORD_EVENT_WORDS[p.event]} photo`} loading="lazy" className="aspect-square w-full rounded-xl object-cover ring-1 ring-border" />
                  </a>
                ) : (
                  <span className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl bg-muted text-xs text-muted-foreground">
                    <ImageOff className="h-5 w-5" />
                    Photo no longer kept
                  </span>
                )}
                <p className="text-sm font-semibold">
                  {RECORD_EVENT_WORDS[p.event]} · {formatLagos(p.at, false)}
                </p>
                {p.store && <p className="truncate text-xs text-muted-foreground">{p.store}</p>}
                {p.where && <p className="line-clamp-2 text-xs text-muted-foreground">{p.where}</p>}
                {p.status && PLACE[p.status] && (
                  <span className={cn('inline-block rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold', PLACE[p.status].good ? 'bg-success/10 text-success' : 'bg-warning/15 text-warning')}>
                    {PLACE[p.status].text}
                    {p.distance_m != null && !PLACE[p.status].good ? ` · ${metres(p.distance_m)}` : ''}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
        )
      })}
    </div>
  )
}
