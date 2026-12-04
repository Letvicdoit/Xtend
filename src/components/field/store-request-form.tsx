'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { formatLagos } from '@/lib/utils'

export interface StoreRequestRow {
  id: string
  name: string
  address: string
  status: 'pending' | 'approved' | 'rejected'
  decision_note: string | null
  created_at: string
}

const BADGE = { pending: 'warning', approved: 'success', rejected: 'destructive' } as const
const WORDS = { pending: 'Waiting', approved: 'Approved', rejected: 'Not added' } as const

/** Suggest a store: its Google Maps link, name and address. The office approves it. */
export function StoreRequestForm() {
  const router = useRouter()
  const [link, setLink] = useState('')
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setSent(false)
    setBusy(true)
    try {
      const res = await fetch('/api/store-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ link, name, address }),
      })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setError(body.error ?? 'It could not be sent. Try again.')
        return
      }
      setSent(true)
      setLink('')
      setName('')
      setAddress('')
      router.refresh()
    } catch {
      setError('No network. Try again when you have signal.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="surface space-y-4 p-4">
      <div className="space-y-1.5">
        <Label htmlFor="sr-link" className="field-label">
          Google Maps link
        </Label>
        <Input
          id="sr-link"
          inputMode="url"
          autoComplete="off"
          placeholder="https://maps.app.goo.gl/…"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          required
        />
        <p className="text-xs text-muted-foreground">In Google Maps open the store, press Share, then Copy link.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="sr-name" className="field-label">
          Store name
        </Label>
        <Input id="sr-name" maxLength={160} value={name} onChange={(e) => setName(e.target.value)} placeholder="Justrite Ogba" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="sr-address" className="field-label">
          Address
        </Label>
        <Input id="sr-address" maxLength={400} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="124 Oba Akran Ave, Ogba, Lagos" required />
      </div>
      {error && <Alert variant="destructive">{error}</Alert>}
      {sent && <Alert variant="success">Sent. You will get a message when the office answers.</Alert>}
      <Button type="submit" className="h-12 w-full" disabled={busy}>
        <Send className="h-4 w-4" />
        {busy ? 'Sending…' : 'Send to the office'}
      </Button>
    </form>
  )
}

export function StoreRequestList({ rows }: { rows: StoreRequestRow[] }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">You have not suggested a store yet.</p>
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id} className="surface space-y-1 p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 font-semibold">{r.name}</p>
            <Badge variant={BADGE[r.status]}>{WORDS[r.status]}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{r.address}</p>
          {r.decision_note && <p className="text-sm">{r.decision_note}</p>}
          <p className="text-xs text-muted-foreground">Sent {formatLagos(r.created_at)}</p>
        </li>
      ))}
    </ul>
  )
}
