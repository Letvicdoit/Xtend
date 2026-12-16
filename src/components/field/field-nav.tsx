'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart3, CalendarDays, ClipboardList, FileText, Home, User } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * A floating dark pill at the bottom, icons only (2026-12-16 design): the page you are on sits in a lighter
 * pill with a filled icon, and the last one is your own photo with a red dot when you have unread messages. Every
 * destination keeps its name for screen readers and an equal-width touch target. The Report and Count tabs only
 * exist for the people who use them.
 */
export function FieldNav({
  canFileReport,
  canCountStock,
  hasMetrics = false,
  avatarUrl = null,
  initials = '',
  unread = false,
}: {
  canFileReport: boolean
  canCountStock: boolean
  /** X Metrics stock and sales, once one of their stores is in it. */
  hasMetrics?: boolean
  /** Their photo, shown as the last tab. */
  avatarUrl?: string | null
  initials?: string
  /** Unread messages: a red dot on the last tab. */
  unread?: boolean
}) {
  const pathname = usePathname()

  const links = [
    { href: '/field', label: 'Home', icon: Home },
    { href: '/field/history', label: 'History', icon: CalendarDays },
    ...(canFileReport ? [{ href: '/field/report', label: 'Report', icon: FileText }] : []),
    ...(canCountStock ? [{ href: '/field/count', label: 'Count', icon: ClipboardList }] : []),
    ...(hasMetrics ? [{ href: '/field/metrics', label: 'Metrics', icon: BarChart3 }] : []),
    { href: '/field/account', label: 'You', icon: User },
  ]

  return (
    <nav className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-30 px-4 pb-2">
      <div className="pointer-events-auto mx-auto flex h-16 w-full max-w-md items-center justify-between gap-1 rounded-full bg-[hsl(24_14%_11%)] p-2 shadow-[0_18px_40px_-16px_rgb(24_18_14/0.6)]">
        {links.map(({ href, label, icon: Icon }) => {
          const active = href === '/field' ? pathname === href : pathname.startsWith(href)
          const you = href === '/field/account'
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex h-12 min-w-0 flex-1 items-center justify-center rounded-full text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                active ? 'bg-white/15' : 'hover:bg-white/10',
              )}
            >
              {you ? (
                <span
                  className={cn(
                    'relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-white/20 text-xs font-bold',
                    active && 'ring-2 ring-white',
                  )}
                >
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : initials ? (
                    initials
                  ) : (
                    <Icon className="h-5 w-5" strokeWidth={1.9} />
                  )}
                </span>
              ) : (
                <Icon className="h-6 w-6 shrink-0" strokeWidth={active ? 2.4 : 1.8} fill={active ? 'currentColor' : 'none'} />
              )}
              {you && unread && <span aria-hidden className="absolute right-[calc(50%-1.25rem)] top-2 h-3 w-3 rounded-full border-2 border-[hsl(24_14%_11%)] bg-red-500" />}
              <span className="sr-only">{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
