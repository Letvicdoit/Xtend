'use client'

import { useEffect, useMemo, useState } from 'react'
import { probeLocation, type LocationProbe } from '@/lib/geo'
import { currentNetwork, type GuidePlatform, type NetworkQuality } from '@/lib/field-guide'
import { diagnoseLocation, SLOW_LOCATION_MS, type LocationDiagnosis } from '@/lib/location-diagnosis'
import { nativePlatform, shiftTrackerState } from '@/lib/native'
import { detectPlatform } from '@/lib/platform'

export interface LocationProgress {
  /** When the search started (ms), null when nothing is being searched for. */
  startedAt: number | null
  readings: number
  bestAccuracyM: number | null
}

function platformNow(): GuidePlatform {
  const native = nativePlatform()
  if (native) return native
  const os = detectPlatform().os
  return os === 'ios' ? 'ios' : os === 'android' ? 'android' : null
}

/**
 * While the phone's location is slow to come, finds out why (lib/location-
 * diagnosis.ts): once the wait passes SLOW_LOCATION_MS it asks the phone a
 * few quick questions (the permission, the Location switch, the internet,
 * the app's own settings) and returns the checklist. Null until then, and
 * once the search is over.
 */
export function useLocationDiagnosis(progress: LocationProgress): LocationDiagnosis | null {
  const { startedAt, readings, bestAccuracyM } = progress
  const [now, setNow] = useState(() => Date.now())
  const [probe, setProbe] = useState<LocationProbe | null>(null)
  const [permission, setPermission] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown')
  const [network, setNetwork] = useState<NetworkQuality>('ok')
  const [native, setNative] = useState<{ location: boolean; batteryUnrestricted: boolean } | null>(null)

  const active = startedAt !== null
  const slow = active && now - startedAt >= SLOW_LOCATION_MS

  // A clock while searching, so the checklist appears on time.
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [active, startedAt])

  // A new search starts with no answers.
  useEffect(() => {
    setProbe(null)
  }, [startedAt])

  // Once slow: ask the phone, once per search.
  useEffect(() => {
    if (!slow) return
    let cancelled = false
    void probeLocation(8000).then((p) => {
      if (!cancelled) setProbe(p)
    })
    navigator.permissions
      ?.query({ name: 'geolocation' as PermissionName })
      .then((r) => {
        if (!cancelled) setPermission(r.state as 'granted' | 'denied' | 'prompt')
      })
      .catch(() => undefined)
    void shiftTrackerState().then((s) => {
      if (!cancelled && s) setNative({ location: s.location, batteryUnrestricted: s.batteryUnrestricted })
    })
    const onNet = () => setNetwork(currentNetwork())
    onNet()
    window.addEventListener('online', onNet)
    window.addEventListener('offline', onNet)
    return () => {
      cancelled = true
      window.removeEventListener('online', onNet)
      window.removeEventListener('offline', onNet)
    }
  }, [slow, startedAt])

  return useMemo(() => {
    if (!slow || startedAt === null) return null
    return diagnoseLocation({
      elapsedMs: now - startedAt,
      permission,
      probe,
      network,
      readings,
      bestAccuracyM,
      native,
      platform: platformNow(),
    })
  }, [slow, startedAt, now, permission, probe, network, readings, bestAccuracyM, native])
}
