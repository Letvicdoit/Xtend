'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Pause, Play, RefreshCw } from 'lucide-react'
import { liveRefreshApplies, LIVE_REFRESH_MS } from '@/lib/live-refresh'
import { cn } from '@/lib/utils'

const KEY = 'xtend-live-refresh'

const lagosTime = () =>
  new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })

/**
 * Keeps the dashboard's figures and lists fresh without reloading the page:
 * every minute, and the moment you come back to the tab, the page's data is
 * fetched again in the background (what you have typed, opened or scrolled
 * stays). It waits while you type or a pop-up is open, and while the tab is
 * hidden. A small pill shows when it last updated; tap it to pause or resume
 * (remembered on this device). Pages that already update themselves (the
 * monitor, messages) are left alone.
 */
export function LiveRefresh() {
  const router = useRouter()
  const pathname = usePathname() ?? ''
  const [paused, setPaused] = useState(false)
  const [updated, setUpdated] = useState<string>(() => lagosTime())
  const [pending, startTransition] = useTransition()
  const wasPending = useRef(false)
  const lastRun = useRef(Date.now())
  const applies = liveRefreshApplies(pathname)

  useEffect(() => {
    try {
      if (window.localStorage.getItem(KEY) === 'off') setPaused(true)
    } catch {
      // Storage blocked: stays on.
    }
  }, [])

  // The time shown is when the new data arrived.
  useEffect(() => {
    if (wasPending.current && !pending) setUpdated(lagosTime())
    wasPending.current = pending
  }, [pending])

  const busy = () => {
    const el = document.activeElement as HTMLElement | null
    const typing = Boolean(el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable))
    return typing || Boolean(document.querySelector('[aria-modal="true"]'))
  }

  const run = useCallback(() => {
    if (document.visibilityState !== 'visible' || navigator.onLine === false || busy()) return
    lastRun.current = Date.now()
    startTransition(() => router.refresh())
  }, [router])

  useEffect(() => {
    if (!applies || paused) return
    lastRun.current = Date.now()
    const timer = window.setInterval(run, LIVE_REFRESH_MS)
    const onVisible = () => {
      // Back on the tab after a while: show what changed straight away.
      if (document.visibilityState === 'visible' && Date.now() - lastRun.current > 20_000) run()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
    }
  }, [applies, paused, run])

  if (!applies) return null

  function toggle() {
    const next = !paused
    setPaused(next)
    try {
      window.localStorage.setItem(KEY, next ? 'off' : 'on')
    } catch {
      // Not remembered.
    }
    if (!next) run()
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={!paused}
      title={paused ? 'Live updates are paused. Tap to resume.' : 'This page updates by itself. Tap to pause.'}
      className="fixed bottom-3 left-3 z-30 flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 text-xs font-semibold text-muted-foreground shadow-soft backdrop-blur hover:text-foreground lg:left-[17rem]"
    >
      {paused ? <Play className="h-3.5 w-3.5" /> : pending ? <RefreshCw className="h-3.5 w-3.5 animate-spin text-brand" /> : <Pause className="h-3.5 w-3.5" />}
      <span className={cn(!paused && 'text-foreground')}>{paused ? 'Live updates paused' : `Live · updated ${updated}`}</span>
    </button>
  )
}
