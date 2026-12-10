'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

/**
 * The most paid Google Maps requests a month (migration 0128). A number is
 * the limit, 0 is no limit, and "Use the server's setting" clears it, so
 * GOOGLE_MONTHLY_LOOKUP_LIMIT (20,000 when unset) applies again.
 */
export function GoogleLimitSetting({ saved, inForce }: { saved: number | null | undefined; inForce: number | null }) {
  const router = useRouter()
  const [value, setValue] = useState(saved != null ? String(saved) : '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  // undefined: the column does not exist yet (migration 0128 not run).
  if (saved === undefined) {
    return <p className="text-xs text-muted-foreground">Run migration 0128 in Supabase to set the Google limit here.</p>
  }

  async function save(limit: number | null) {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/google-limit', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit }),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(json.error ?? 'It could not be saved.')
      setValue(limit != null ? String(limit) : '')
      setMessage({
        ok: true,
        text:
          limit == null
            ? "Saved. The server's setting applies again."
            : limit === 0
              ? 'Saved. No limit: Google is asked every time.'
              : `Saved. At most ${limit.toLocaleString()} Google requests a month.`,
      })
      router.refresh()
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : 'It could not be saved.' })
    } finally {
      setBusy(false)
    }
  }

  function saveTyped() {
    const text = value.trim().replace(/,/g, '')
    const n = Number(text)
    if (!text || !Number.isInteger(n) || n < 0 || n > 10_000_000) {
      setMessage({ ok: false, text: 'Give the limit as a whole number from 0 to 10,000,000 (0 for no limit).' })
      return
    }
    void save(n)
  }

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <p className="text-sm font-semibold">Monthly limit on Google requests</p>
      <p className="text-xs text-muted-foreground">
        In force now: <strong>{inForce == null ? 'no limit' : `${inForce.toLocaleString()} a month`}</strong>
        {saved == null ? " (the server's setting)" : ' (set here)'}. When it is reached Xtend uses OpenStreetMap until next month, and the Google
        check on store requests is skipped.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1 text-sm font-semibold">
          Requests a month
          <Input inputMode="numeric" className="h-11 w-40" placeholder="e.g. 20000" value={value} onChange={(e) => setValue(e.target.value)} />
        </label>
        <Button className="h-11" disabled={busy} onClick={saveTyped}>
          Save limit
        </Button>
        <Button className="h-11" variant="outline" disabled={busy} onClick={() => void save(0)}>
          No limit
        </Button>
        <Button className="h-11" variant="ghost" disabled={busy} onClick={() => void save(null)}>
          Use the server&apos;s setting
        </Button>
      </div>
      {message && <Alert variant={message.ok ? 'success' : 'destructive'}>{message.text}</Alert>}
    </div>
  )
}
