'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * A dashboard section an admin can fold away to keep the page short. The
 * choice is remembered on this device (per `id`). Open on first sight. The
 * content stays on the page while folded (just hidden), so a filter form
 * keeps what was typed.
 */
export function CollapsiblePanel({
  id,
  title,
  summary,
  icon,
  className,
  children,
}: {
  id: string
  title: string
  /** One short line shown beside the title, mainly useful while folded. */
  summary?: string
  icon?: ReactNode
  className?: string
  children: ReactNode
}) {
  const key = `xtend-panel-${id}`
  const [open, setOpen] = useState(true)

  useEffect(() => {
    try {
      if (window.localStorage.getItem(key) === 'closed') setOpen(false)
    } catch {
      // Storage blocked: stay open.
    }
  }, [key])

  function toggle() {
    const next = !open
    setOpen(next)
    try {
      window.localStorage.setItem(key, next ? 'open' : 'closed')
    } catch {
      // Not remembered; it still folds.
    }
  }

  return (
    <section className={className}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={`${key}-body`}
        className="flex min-h-11 w-full items-center gap-2 text-left"
      >
        {icon && <span className="text-brand">{icon}</span>}
        <span className="text-base font-bold">{title}</span>
        {summary && <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{summary}</span>}
        <ChevronDown className={cn('ml-auto h-5 w-5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      <div id={`${key}-body`} hidden={!open} className="pt-3">
        {children}
      </div>
    </section>
  )
}
