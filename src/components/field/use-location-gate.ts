'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { GeoBlocked, freshFix, requireFix, type Fix, type GeoBlockReason, type SampledFix } from '@/lib/geo'
import type { LocationProgress } from '@/components/field/use-location-diagnosis'

/** A location this recent is used again for a clock-in, without waiting (and refreshed when older). */
export const REUSE_FIX_MS = 45_000

export type GateStatus = 'checking' | 'ready' | 'blocked'

interface GateState {
  status: GateStatus
  fix: SampledFix | null
  reason: GeoBlockReason | null
  message: string | null
}

/**
 * The location gate. A user who cannot produce a live, accurate fix never
 * reaches the clock-in screen, and every block is reported to the server so
 * the admin sees it.
 */
export function useLocationGate() {
  const [state, setState] = useState<GateState>({
    status: 'checking',
    fix: null,
    reason: null,
    message: null,
  })
  const reported = useRef<string | null>(null)
  // How the search is going, for "why is my location slow?".
  const [progress, setProgress] = useState<LocationProgress>({ startedAt: null, readings: 0, bestAccuracyM: null })
  const searching = useRef(false)

  const report = useCallback(async (reason: GeoBlockReason, accuracy?: number) => {
    // One report per reason per mount. The server also throttles.
    if (reported.current === reason) return
    reported.current = reason
    try {
      await fetch('/api/location-block', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, accuracy_m: accuracy ?? null }),
      })
    } catch {
      // Offline. The block still stands; we simply cannot log it yet.
    }
  }, [])

  const check = useCallback(async (quiet = false) => {
    if (searching.current) return null
    searching.current = true
    // A quiet refresh keeps the screen as it is while it reads again.
    if (!quiet) setState((s) => ({ ...s, status: 'checking' }))
    setProgress({ startedAt: Date.now(), readings: 0, bestAccuracyM: null })
    const onReading = (fix: Fix) =>
      setProgress((p) => ({
        ...p,
        readings: p.readings + 1,
        bestAccuracyM: p.bestAccuracyM === null ? fix.accuracy_m : Math.min(p.bestAccuracyM, fix.accuracy_m),
      }))
    try {
      const fix = await requireFix(undefined, onReading)
      reported.current = null
      setState({ status: 'ready', fix, reason: null, message: null })
      return fix
    } catch (error) {
      if (quiet) return null
      const blocked =
        error instanceof GeoBlocked
          ? error
          : new GeoBlocked('position_unavailable', 'Location is unavailable right now.')
      void report(blocked.reason, blocked.accuracy_m)
      setState({
        status: 'blocked',
        fix: null,
        reason: blocked.reason,
        message: blocked.message,
      })
      return null
    } finally {
      searching.current = false
      setProgress((p) => ({ ...p, startedAt: null }))
    }
  }, [report])

  useEffect(() => {
    void check()
  }, [check])

  // Someone who turns location on in Settings and comes back to Xtend gets a
  // working screen without having to tap Try again.
  const blocked = state.status === 'blocked'
  useEffect(() => {
    if (!blocked) return
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [blocked, check])

  // Too rough or no fix yet, with permission given: GPS often sharpens after
  // a few seconds (indoors, just unlocked). Keep reading quietly every 20 s
  // while the screen is open, so the block clears by itself.
  const softBlock = blocked && (state.reason === 'low_accuracy' || state.reason === 'position_unavailable')
  useEffect(() => {
    if (!softBlock) return
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void check(true)
    }, 20_000)
    return () => clearInterval(t)
  }, [softBlock, check])

  // Back on the screen with an old location: read it again quietly, so a
  // clock-in straight after does not wait for the GPS.
  const ready = state.status === 'ready'
  const fixRef = useRef<SampledFix | null>(null)
  fixRef.current = state.fix
  useEffect(() => {
    if (!ready) return
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !freshFix(fixRef.current, REUSE_FIX_MS)) void check(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [ready, check])

  return { ...state, progress, retry: () => check() }
}
