'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ExternalLink, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { formatLagos } from '@/lib/utils'

export interface AdminStoreRequest {
  id: string
  name: string
  address: string
  map_link: string | null
  lat: number
  lng: number
  status: 'pending' | 'approved' | 'rejected'
  decision_note: string | null
  already_added: boolean
  google_status?: 'confirmed' | 'unchecked'
  google_name?: string | null
  google_address?: string | null
  google_distance_m?: number | null
  created_at: string
  decided_at: string | null
  person: string
}

/** The switch: can staff suggest a store from their phones? */
export function StoreRequestsSwitch({ on }: { on: boolean | null }) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(on ?? true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  if (on === null) return <Alert variant="info">Run migration 0121 in Supabase to use store requests.</Alert>

  async function save(next: boolean) {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/store-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ on: next }),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(json.error ?? 'It could not be saved.')
      setEnabled(next)
      setMessage({ ok: true, text: next ? 'On. Staff can suggest a store from their phones.' : 'Off. Staff no longer see Add a store.' })
      router.refresh()
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : 'It could not be saved.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
        <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--brand))]" checked={enabled} disabled={busy} onChange={(e) => save(e.target.checked)} />
        Let merchandisers and marketers suggest a store from their phones
      </label>
      {message && <Alert variant={message.ok ? 'success' : 'destructive'}>{message.text}</Alert>}
    </div>
  )
}

/** One waiting request: look at it on the map, then approve (with the store's area) or decline. */
export function RequestCard({ r }: { r: AdminStoreRequest }) {
  const router = useRouter()
  const [radius, setRadius] = useState('150')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function answer(approve: boolean) {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/store-requests/${r.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approve, note: note || undefined, radius: Number(radius) || 150 }),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setError(json.error ?? 'It could not be saved.')
        return
      }
      router.refresh()
    } catch {
      setError('No network. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="surface min-w-0 space-y-3 p-4">
      <div>
        <p className="font-bold">{r.name}</p>
        <p className="text-sm text-muted-foreground">{r.address}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Sent by <span className="font-semibold text-foreground">{r.person}</span> · {formatLagos(r.created_at)}
        </p>
      </div>
      {r.google_status === 'confirmed' ? (
        <p className="rounded-xl bg-success/10 px-3 py-2 text-sm font-semibold text-success">
          Confirmed on Google Maps{r.google_name ? `: ${r.google_name}` : ''}
          {r.google_address ? `, ${r.google_address}` : ''}
          {r.google_distance_m != null ? ` (their pin is ${r.google_distance_m} m from Google's)` : ''}
        </p>
      ) : (
        <p className="rounded-xl bg-warning/10 px-3 py-2 text-sm font-semibold text-warning">
          Google Maps could not be asked (no key, or the month&apos;s limit). Check the pin yourself before approving.
        </p>
      )}
      <a
        href={`https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand"
      >
        <ExternalLink className="h-4 w-4" />
        Check the pin on Google Maps
      </a>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold">
          Store area (metres)
          <Input inputMode="numeric" value={radius} onChange={(e) => setRadius(e.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-semibold">
          Note to them (optional)
          <Input maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button className="h-11" disabled={busy} onClick={() => answer(true)}>
          <Check className="h-4 w-4" />
          Approve and allocate
        </Button>
        <Button className="h-11" variant="outline" disabled={busy} onClick={() => answer(false)}>
          <X className="h-4 w-4" />
          Decline
        </Button>
      </div>
    </li>
  )
}
