'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { ChevronDown } from 'lucide-react'

/**
 * The collapse button on a section heading (SectionTitle). Collapsing hides
 * what follows the heading in the page, and expanding shows it again; the
 * choice is remembered on this browser, per page and heading.
 *
 * What counts as "what follows": the heading's following siblings, or, when
 * the heading has none (it sits in a small wrapper of its own), the wrapper's.
 * Done on the page itself rather than by wrapping the content, so every
 * section keeps its own layout and nothing about the server pages changes.
 */
function followers(from: HTMLElement | null): HTMLElement[] {
  let node: HTMLElement | null = from
  for (let climbed = 0; node && climbed < 3; climbed++) {
    const out: HTMLElement[] = []
    for (let n = node.nextElementSibling; n; n = n.nextElementSibling) {
      if (n instanceof HTMLElement) out.push(n)
    }
    if (out.length) return out
    node = node.parentElement
  }
  return []
}

export function FoldToggle({ name }: { name: string }) {
  const button = useRef<HTMLButtonElement | null>(null)
  const pathname = usePathname()
  const key = `xtend-fold:${pathname}:${name}`
  const [open, setOpen] = useState(true)

  const apply = useCallback((show: boolean) => {
    // The heading row is this button's grandparent: the SectionTitle root.
    const root = button.current?.closest<HTMLElement>('[data-fold-root]') ?? null
    // Inline display, not the `hidden` attribute: a Tailwind class such as
    // `grid` or `flex` on the section outranks it.
    for (const el of followers(root)) el.style.display = show ? '' : 'none'
  }, [])

  useEffect(() => {
    let saved: string | null = null
    try {
      saved = window.localStorage.getItem(key)
    } catch {
      // Storage blocked: sections simply start open.
    }
    if (saved === 'closed') {
      setOpen(false)
      apply(false)
    }
  }, [key, apply])

  return (
    <button
      ref={button}
      type="button"
      aria-expanded={open}
      aria-label={open ? `Collapse ${name}` : `Expand ${name}`}
      title={open ? 'Collapse' : 'Expand'}
      onClick={() => {
        const next = !open
        setOpen(next)
        apply(next)
        try {
          window.localStorage.setItem(key, next ? 'open' : 'closed')
        } catch {
          // Not remembered; it still works for this visit.
        }
      }}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
    >
      <ChevronDown className={`h-4 w-4 transition-transform ${open ? '' : '-rotate-90'}`} />
    </button>
  )
}
