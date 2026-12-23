import { Palmtree } from 'lucide-react'
import { addDays, longDate } from '@/lib/utils'

export interface CompanyBreak {
  title: string
  from_date: string
  to_date: string
  close_clock_in: boolean
}

/**
 * The company is on break (0138): says so on the home screen with the day
 * they resume, or warns that a break is coming up. Clocking in is closed for
 * the break when the office chose so (the home screen then hides it).
 */
export function BreakBanner({ current, next, today }: { current: CompanyBreak | null; next: CompanyBreak | null; today: string }) {
  if (current) {
    const resume = addDays(current.to_date, 1)
    return (
      <div className="flex items-start gap-3 rounded-2xl bg-sky-100 px-4 py-3 text-sky-950" role="status">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/70">
          <Palmtree className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold">{current.title}: you are on break</p>
          <p className="text-xs leading-snug">
            Enjoy the holiday. You resume on <strong>{longDate(resume)}</strong>
            {current.close_clock_in ? ', and you can clock in from then.' : '.'}
          </p>
        </div>
      </div>
    )
  }
  if (next && next.from_date > today && next.from_date <= addDays(today, 14)) {
    return (
      <div className="flex items-start gap-3 rounded-2xl bg-sky-50 px-4 py-3 text-sky-950" role="status">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/70">
          <Palmtree className="h-5 w-5" />
        </span>
        <p className="min-w-0 text-xs leading-snug">
          <strong>{next.title}</strong> starts on {longDate(next.from_date)}. You resume on{' '}
          <strong>{longDate(addDays(next.to_date, 1))}</strong>.
        </p>
      </div>
    )
  }
  return null
}
