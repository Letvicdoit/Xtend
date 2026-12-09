'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { BellRing, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { haversineMetres } from '@/lib/geo'
import { leftTheStore, type PhoneWatch } from '@/lib/visit-leave'

/** How long the buzz pattern takes, and how often it repeats while they are away. */
const BUZZ = [800, 400, 800, 400, 800]
const REPEAT_MS = 6000
const REFRESH_MS = 90_000

let audio: AudioContext | null = null

/** Three loud beeps. The phone may refuse sound until the person has touched the screen: then only the buzz and the banner. */
function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    audio ??= new Ctx()
    void audio.resume()
    for (let i = 0; i < 3; i += 1) {
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      osc.type = 'square'
      osc.frequency.value = i % 2 ? 740 : 988
      const t = audio.currentTime + i * 0.35
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
      osc.connect(gain).connect(audio.destination)
      osc.start(t)
      osc.stop(t + 0.32)
    }
  } catch {
    // No sound on this phone right now.
  }
}

/**
 * The leave alarm while the app is open (2026-12-10): someone who steps out
 * of the store they are checked in at without checking out, or away from
 * their store after they may clock out without clocking out, gets a red
 * banner, a buzz and three beeps, repeating every few seconds until they go
 * back, act, or tap Quiet. (The phone's tracker rings the same when the app
 * is closed; an iPhone shows nothing sound-wise while the app is open, so
 * this is its alarm too.) Nothing here is sent anywhere.
 */
export function LeaveAlarm() {
  const [watch, setWatch] = useState<PhoneWatch | null>(null)
  const [away, setAway] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const watchId = useRef<number | null>(null)

  const refresh = useCallback(async () => {
    if (document.visibilityState !== 'visible') return
    try {
      const res = await fetch('/api/leave-watch', { cache: 'no-store' })
      if (!res.ok) return
      const json = (await res.json()) as { watch: PhoneWatch | null }
      setWatch((current) => {
        if (current?.id !== json.watch?.id) {
          setAway(false)
          setQuiet(false)
        }
        return json.watch
      })
    } catch {
      // No network: the phone's own alarm and the next try still work.
    }
  }, [])

  // What to watch: now, every minute and a half, when the app comes back, and after a check-in or check-out.
  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => void refresh(), REFRESH_MS)
    const onVisible = () => void refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('xtend-visit-changed', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('xtend-visit-changed', onVisible)
    }
  }, [refresh])

  // Where they are, only while there is something to watch.
  useEffect(() => {
    if (!watch || !('geolocation' in navigator)) return
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const d = haversineMetres(pos.coords.latitude, pos.coords.longitude, watch.lat, watch.lng)
        const out = leftTheStore(d, watch.radius_m, pos.coords.accuracy)
        if (out === true) setAway(true)
        else if (out === false && d <= watch.radius_m) {
          setAway(false)
          setQuiet(false)
        }
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 30_000 },
    )
    watchId.current = id
    return () => {
      navigator.geolocation.clearWatch(id)
      watchId.current = null
    }
  }, [watch])

  // The buzz and the beeps, while away and not quiet.
  const ringing = Boolean(watch) && away && !quiet
  useEffect(() => {
    if (!ringing) return
    const go = () => {
      if (document.visibilityState !== 'visible') return
      try {
        navigator.vibrate?.(BUZZ)
      } catch {
        // This phone cannot buzz from the app.
      }
      beep()
    }
    go()
    const timer = window.setInterval(go, REPEAT_MS)
    return () => {
      window.clearInterval(timer)
      try {
        navigator.vibrate?.(0)
      } catch {
        // Nothing to stop.
      }
    }
  }, [ringing])

  if (!watch || !away) return null
  return (
    <div role="alert" className="safe-top fixed inset-x-0 top-0 z-[60] bg-destructive px-4 pb-3 pt-3 text-destructive-foreground shadow-lg">
      <div className="mx-auto flex max-w-md items-start gap-3">
        <BellRing className="mt-0.5 h-6 w-6 shrink-0 animate-pulse" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-base font-extrabold">{watch.title}</p>
          <p className="text-sm">{watch.body}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link href="/field" className="inline-flex h-11 items-center rounded-xl bg-white px-4 text-sm font-bold text-destructive">
              {watch.kind === 'visit' ? 'Check out now' : 'Clock out now'}
            </Link>
            {!quiet && (
              <Button type="button" variant="outline" className="h-11 border-white/70 bg-transparent text-white hover:bg-white/10" onClick={() => setQuiet(true)}>
                <VolumeX className="h-4 w-4" />
                Quiet
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
