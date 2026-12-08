import Link from 'next/link'
import { DAY_COLOUR, ORANGE } from '@/lib/chart-colours'
import { weekday, type DayStatus } from '@/lib/attendance-report'
import type { StripDay } from '@/lib/attendance-strip'

const MARK: Record<DayStatus, string> = { on_time: '', late: 'L', off_site: 'O', absent: 'A', off: '–', leave: 'Lv', none: '' }
const DAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

const STYLE: Record<DayStatus, React.CSSProperties> = {
  on_time: { background: DAY_COLOUR.on_time, color: '#fff' },
  late: { background: DAY_COLOUR.late, color: ORANGE.dark },
  off_site: { background: DAY_COLOUR.off_site, color: '#fff' },
  absent: { background: DAY_COLOUR.absent, color: '#fff' },
  off: { background: DAY_COLOUR.off, color: '#6f6862' },
  leave: { background: DAY_COLOUR.leave, color: ORANGE.deep, boxShadow: `inset 0 0 0 1px ${ORANGE.pale}` },
  none: { background: 'transparent', color: '#6f6862', boxShadow: 'inset 0 0 0 1px #e7e3df' },
}

/**
 * The last seven days of one person's attendance, a square a day under
 * their row (the letter says what colour says: L late, O off site,
 * A not in, – day off, Lv leave). A square opens that person's day.
 */
export function AttendanceStrip({ personId, days }: { personId: string; days: StripDay[] }) {
  if (!days.length) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-[3px]" role="group" aria-label="Attendance, last 7 days">
        {days.map((d) => (
          <Link
            key={d.date}
            href={`/admin/attendance/day?person=${personId}&date=${d.date}`}
            title={d.title}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[0.6875rem] font-bold leading-none"
            style={STYLE[d.status]}
          >
            {MARK[d.status] || <span className="sr-only">{d.title}</span>}
            <span className="sr-only">{DAY_LETTER[weekday(d.date)]}</span>
          </Link>
        ))}
      </div>
      <Link href={`/admin/attendance?user_id=${personId}`} className="text-xs font-semibold text-brand">
        All attendance
      </Link>
    </div>
  )
}
