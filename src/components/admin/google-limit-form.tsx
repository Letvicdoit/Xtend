'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Gauge } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { SectionTitle } from '@/components/admin/page-kit'

/**
 * The office's monthly limit on paid Google place requests (migration 0128).
 * `setting` is what an admin saved: null = the server's setting, 0 = no limit.
 * `inForce` is the limit that applies now (null = none).
 */
export function GoogleLimitForm({ setting, inForce, ready }: { setting: number | null; inForce: number | null; ready: boolean }) {
  const router = useRouter()
  const [value, setValue] = useState(setting != null && setting > 0 ? String(setting) : '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  if (!ready) return <p className="text-xs text-muted-foreground">Run migration 0128 in Supabase to set the Google limit here.</p>

  async function save(limit: number | null, done: string) {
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
      setMessage({ ok: true, text: done })
      router.refresh()
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : 'It could not be saved.' })
    } finally {
      setBusy(false)
    }
  }

  const n = Number(value)
  const valid = value.trim() !== '' && Number.isInteger(n) && n > 0

  return (
    <section className="surface space-y-2 p-4 sm:p-5">
      <SectionTitle icon={Gauge} title="Google monthly limit" />
      <p className="text-sm text-muted-foreground">
        Google place requests are paid. Once this month&apos;s requests reach the limit, Xtend uses OpenStreetMap until
        next month. Now:{' '}
        <strong className="text-foreground">{inForce == null ? 'no limit' : `${inForce.toLocaleString()} a month`}</strong>
        {setting == null && ' (the default; you have not set one)'}.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm font-semibold">
          Most requests a month
          <input
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={busy}
            placeholder="20000"
            className="mt-1 block h-11 w-40 rounded-xl border border-border bg-background px-3 text-base"
          />
        </label>
        <button
          type="button"
          disabled={busy || !valid}
          onClick={() => void save(n, `Saved. Google stops at ${n.toLocaleString()} requests a month.`)}
          className="h-11 rounded-xl bg-brand px-4 text-sm font-bold text-white disabled:opacity-50"
        >
          Save limit
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void save(0, 'Saved. There is no limit now. Watch the bill in Google Cloud.')}
          className="h-11 rounded-xl border border-border px-4 text-sm font-semibold disabled:opacity-50"
        >
          No limit
        </button>
        <button
          type="button"
          disabled={busy || setting == null}
          onClick={() => void save(null, 'Back to the default.')}
          className="h-11 rounded-xl border border-border px-4 text-sm font-semibold disabled:opacity-50"
        >
          Use the default
        </button>
      </div>
      {message && <Alert variant={message.ok ? 'success' : 'destructive'}>{message.text}</Alert>}
    </section>
  )
}
