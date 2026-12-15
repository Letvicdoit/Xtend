'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ExternalLink, Pencil, RotateCcw, Trash2, X } from 'lucide-react'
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
  outlet_id?: string | null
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

const AUTO_CHOICES: { value: 'off' | 'google' | 'all'; label: string; help: string }[] = [
  { value: 'off', label: 'No: I answer each one', help: 'Every suggested store waits for you or the supervisor.' },
  { value: 'google', label: 'Only stores Google Maps confirmed', help: 'Approved at once and allocated to the person. Anything Google could not confirm waits for you.' },
  { value: 'all', label: 'Every store they suggest', help: 'Approved at once. Use it only if you trust the team: nobody checks the pin first.' },
]

/** Should suggested stores approve themselves? (0131) */
export function StoreAutoApprove({ mode }: { mode: 'off' | 'google' | 'all' | null }) {
  const router = useRouter()
  const [value, setValue] = useState(mode ?? 'off')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  if (mode === null) return <Alert variant="info">Run migration 0131 in Supabase to approve stores automatically.</Alert>

  async function save(next: 'off' | 'google' | 'all') {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/store-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auto: next }),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(json.error ?? 'It could not be saved.')
      setValue(next)
      setMessage({ ok: true, text: 'Saved.' })
      router.refresh()
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : 'It could not be saved.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">Approve suggested stores automatically?</p>
      {AUTO_CHOICES.map((c) => (
        <label key={c.value} className="flex min-h-11 items-start gap-3 text-sm">
          <input
            type="radio"
            name="store-auto"
            className="mt-0.5 h-5 w-5 accent-[hsl(var(--brand))]"
            checked={value === c.value}
            disabled={busy}
            onChange={() => void save(c.value)}
          />
          <span>
            <span className="block font-semibold">{c.label}</span>
            <span className="block text-xs text-muted-foreground">{c.help}</span>
          </span>
        </label>
      ))}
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
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(r.name)
  const [address, setAddress] = useState(r.address)
  const [link, setLink] = useState('')

  async function saveEdit() {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/store-requests/${r.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, address, link: link || undefined }),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setError(json.error ?? 'It could not be saved.')
        return
      }
      setEditing(false)
      setLink('')
      router.refresh()
    } catch {
      setError('No network. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!window.confirm(`Delete the request for ${r.name}? ${r.person} is told it was removed. Nothing else changes.`)) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/store-requests/${r.id}`, { method: 'DELETE' })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setError(json.error ?? 'It could not be deleted.')
        return
      }
      router.refresh()
    } catch {
      setError('No network. Try again.')
    } finally {
      setBusy(false)
    }
  }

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
      {editing && (
        <div className="space-y-3 rounded-xl border border-border p-3">
          <label className="block space-y-1 text-sm font-semibold">
            Store name
            <Input maxLength={160} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block space-y-1 text-sm font-semibold">
            Address
            <Input maxLength={400} value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          <label className="block space-y-1 text-sm font-semibold">
            New Google Maps link (optional, replaces the pin)
            <Input inputMode="url" placeholder="https://maps.app.goo.gl/…" value={link} onChange={(e) => setLink(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button className="h-11" disabled={busy} onClick={() => void saveEdit()}>
              Save changes
            </Button>
            <Button className="h-11" variant="outline" disabled={busy} onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">An edited request is no longer marked as checked by Google Maps.</p>
        </div>
      )}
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
        <Button className="h-11" variant="outline" disabled={busy} onClick={() => setEditing((e) => !e)}>
          <Pencil className="h-4 w-4" />
          Edit
        </Button>
        <Button className="h-11 text-destructive" variant="ghost" disabled={busy} onClick={() => void remove()}>
          <Trash2 className="h-4 w-4" />
          Delete
        </Button>
      </div>
    </li>
  )
}

/** An answered request: look at it, take the answer back so it can be edited and answered again, or delete the record. */
export function AnsweredCard({ r }: { r: AdminStoreRequest }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function call(url: string, method: 'POST' | 'DELETE', after: (json: { store_removed?: boolean; store_kept?: boolean }) => void) {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(url, { method })
      const json = (await res.json().catch(() => ({}))) as { error?: string; store_removed?: boolean; store_kept?: boolean }
      if (!res.ok) {
        setError(json.error ?? 'It could not be done.')
        return
      }
      after(json)
      router.refresh()
    } catch {
      setError('No network. Try again.')
    } finally {
      setBusy(false)
    }
  }

  function revoke() {
    const consequence =
      r.status === 'approved'
        ? `${r.person} loses ${r.name} from their stores, and the store is removed if nobody else uses it. `
        : ''
    if (!window.confirm(`Take back the answer for ${r.name}? ${consequence}${r.person} is told. It goes back to Waiting for you so you can edit and answer it again.`)) return
    void call(`/api/admin/store-requests/${r.id}/revoke`, 'POST', (json) =>
      setMessage(json.store_removed ? 'Taken back. The store was removed.' : json.store_kept ? 'Taken back. The store stays because others use it.' : 'Taken back.'),
    )
  }

  function remove() {
    if (!window.confirm(`Delete the record of ${r.name}? ${r.status === 'approved' ? 'The store and the allocation stay. ' : ''}${r.person} is told it was removed.`)) return
    void call(`/api/admin/store-requests/${r.id}`, 'DELETE', () => undefined)
  }

  return (
    <li className="surface min-w-0 space-y-2 p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{r.name}</p>
          <p className="text-muted-foreground">{r.address}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${r.status === 'approved' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'}`}
        >
          {r.status === 'approved' ? 'Approved' : 'Declined'}
        </span>
      </div>
      <p className="text-muted-foreground">
        {r.person} · {r.decided_at ? formatLagos(r.decided_at) : ''}
        {r.already_added ? ' · store was already added, so they were allocated to it' : ''}
      </p>
      {r.decision_note && <p>{r.decision_note}</p>}
      <div className="flex flex-wrap items-center gap-x-3">
        <a href={`https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand">
          <ExternalLink className="h-4 w-4" />
          View on Google Maps
        </a>
        {r.status === 'approved' && r.outlet_id && (
          <a href="/admin/outlets" className="inline-flex min-h-11 items-center font-semibold text-brand">
            Open Outlets
          </a>
        )}
      </div>
      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button className="h-11" variant="outline" disabled={busy} onClick={revoke}>
          <RotateCcw className="h-4 w-4" />
          Take back and reconsider
        </Button>
        <Button className="h-11 text-destructive" variant="ghost" disabled={busy} onClick={remove}>
          <Trash2 className="h-4 w-4" />
          Delete
        </Button>
      </div>
    </li>
  )
}
