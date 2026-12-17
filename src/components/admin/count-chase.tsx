import Link from 'next/link'
import { PackageSearch } from 'lucide-react'
import { Panel } from '@/components/admin/page-kit'
import { buttonVariants } from '@/components/ui/button'
import type { ChaseRow } from '@/lib/count-chase'
import { cn, longDate } from '@/lib/utils'

/** Merchandisers who have not sent their store count, flagged for the office. */
export function CountChase({ rows, showLink = true }: { rows: ChaseRow[]; showLink?: boolean }) {
  if (!rows.length) return null
  const flagged = rows.filter((r) => r.flagged)
  const sent = rows.length - rows.filter((r) => !r.counted).length
  return (
    <Panel
      icon={PackageSearch}
      tone={flagged.length ? 'bad' : 'good'}
      title={flagged.length ? `${flagged.length} merchandiser${flagged.length === 1 ? '' : 's'} not counted` : 'Store counts are up to date'}
      note={`${sent} of ${rows.length} merchandisers have sent a store count this month.`}
      aside={
        showLink && flagged.length > 0 ? (
          <Link href="/admin/store-counts" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
            Ask them to count
          </Link>
        ) : undefined
      }
    >
      {flagged.length > 0 ? (
        <ul className="divide-y divide-border text-sm">
          {flagged.map((r) => (
            <li key={r.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="font-semibold">{r.full_name}</span>
              <span className="text-destructive">{r.why}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Nobody is behind. A merchandiser is flagged here when nothing has been sent this month and month-end counting
          is open, or a count you asked for is past its date.
        </p>
      )}
      {rows.some((r) => r.counted && r.last_count_on) && flagged.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Latest count: {longDate(rows.map((r) => r.last_count_on).filter(Boolean).sort().at(-1)!)}.
        </p>
      )}
    </Panel>
  )
}
