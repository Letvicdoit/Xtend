'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert } from '@/components/ui/alert'

/** The office's switch for the leave alarm (migration 0125). */
export function LeaveAlarmSwitch({ on }: { on: boolean | null }) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(on ?? true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  if (on === null) return <p className="text-xs text-muted-foreground">Run migration 0125 in Supabase to use the leave alarm switch.</p>

  async function save(next: boolean) {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/leave-alarm', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ on: next }),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(json.error ?? 'It could not be saved.')
      setEnabled(next)
      setMessage({ ok: true, text: next ? 'On. Phones ring and vibrate when someone leaves without checking out.' : 'Off. Phones no longer ring for this.' })
      router.refresh()
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : 'It could not be saved.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-foreground">
        <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--brand))]" checked={enabled} disabled={busy} onChange={(e) => void save(e.target.checked)} />
        Ring and vibrate when someone moves away without checking out
      </label>
      {message && <Alert variant={message.ok ? 'success' : 'destructive'}>{message.text}</Alert>}
    </div>
  )
}
