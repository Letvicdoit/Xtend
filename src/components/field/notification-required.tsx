'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { BellRing, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePush } from '@/components/field/use-push'
import { isNativeApp } from '@/lib/native'

/** Screens that stay open while notifications are off, so help is always one tap away. */
const OPEN_ANYWAY = ['/field/support', '/field/guide']

/**
 * Notifications must be on (2026-12-10): until they are, the whole field
 * app is replaced by one screen that turns them on in one tap, or says how
 * to unblock them in the phone's settings. It looks again every half
 * minute and when the person comes back to the app, so it clears by itself
 * once they have turned them on. Not shown to someone an admin excused
 * (a phone that cannot receive them), or while the phone says it cannot
 * (an old browser): the clock-in screen explains that case. Support and the
 * guide stay open.
 */
export function NotificationRequired({ exempt }: { exempt: boolean }) {
  const { state, error, enable, recheck } = usePush()
  const pathname = usePathname() ?? ''

  useEffect(() => {
    if (exempt) return
    const again = () => {
      if (document.visibilityState === 'visible') void recheck()
    }
    const timer = window.setInterval(again, 30_000)
    document.addEventListener('visibilitychange', again)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', again)
    }
  }, [exempt, recheck])

  if (exempt) return null
  if (state !== 'off' && state !== 'denied') return null
  if (OPEN_ANYWAY.some((p) => pathname.startsWith(p))) return null
  const native = isNativeApp()

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="notif-required-title" className="safe-top safe-bottom fixed inset-0 z-[80] flex flex-col justify-center overflow-y-auto bg-background px-6 py-8">
      <div className="mx-auto w-full max-w-sm space-y-4 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-tint text-brand">
          <BellRing className="h-8 w-8" />
        </span>
        <h1 id="notif-required-title" className="text-xl font-extrabold">
          Turn on notifications to use Xtend
        </h1>
        <p className="text-sm text-muted-foreground">
          Xtend needs to reach you during your shift: reminders to clock in and out, messages from your supervisor and
          the office. You cannot use Xtend until notifications are on.
        </p>

        {state === 'off' && (
          <Button size="xl" className="w-full" onClick={() => void enable()}>
            <BellRing className="h-5 w-5" />
            Turn on notifications
          </Button>
        )}

        {state === 'denied' && (
          <div className="space-y-3 rounded-2xl bg-muted p-4 text-left text-sm">
            <p className="font-semibold">Notifications are blocked for Xtend</p>
            <p className="text-muted-foreground">
              {native
                ? "Open your phone's Settings, then Apps (or Notifications on iPhone), then Xtend, and turn Notifications on. Then come back here."
                : "Tap the lock or settings icon next to the web address (or open your phone's Settings, then Apps, then Chrome or Xtend), choose Notifications and set it to Allow. Then come back here."}
            </p>
            <Button type="button" variant="outline" className="h-12 w-full" onClick={() => void recheck()}>
              <RefreshCw className="h-4 w-4" />
              I turned them on
            </Button>
          </div>
        )}

        {error && <p className="text-sm text-destructive">{error}</p>}
        <p className="text-xs text-muted-foreground">
          Need help?{' '}
          <a href="/field/support" className="font-semibold text-brand underline">
            Message the office
          </a>
        </p>
      </div>
    </div>
  )
}
