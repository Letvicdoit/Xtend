'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Palmtree } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Panel } from '@/components/admin/page-kit'
import { addDays, longDate } from '@/lib/utils'

export interface BreakRow {
  id: string
  title: string
  from_date: string
  to_date: string
  close_clock_in: boolean
}

/** The office sets a company break (the Christmas holiday): staff calendars show it and say when they resume (0138). */
export function BreakManager({ breaks, today }: { breaks: BreakRow[]; today: string }) {
  const router = useRouter()
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState('')
  const [title, setTitle] = useState('Holiday break')
  const [close, setClose] = useState(true)
  const [tell, setTell] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  async function call(method: 'POST' | 'DELETE', body: unknown) {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/breaks', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const json = (await res.json().catch(() => ({}))) as { error?: string; told?: number }
      if (!res.ok) throw new Error(json.error ?? 'It could not be saved.')
      setMessage({ ok: true, text: method === 'POST' ? `Break set.${json.told ? ` ${json.told} people were told.` : ''}` : 'Break removed.' })
      router.refresh()
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : 'It could not be saved.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel
      icon={Palmtree}
      title="Company break"
      note="For the Christmas holiday and the like: every marketer and merchandiser is on break between these dates, their calendars say so, and the app tells them the day they resume. Nobody is counted absent."
    >
      {breaks.length > 0 && (
        <ul className="divide-y divide-border text-sm">
          {breaks.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <span className="font-semibold">{b.title}</span>: {longDate(b.from_date)} to {longDate(b.to_date)}. Back on{' '}
                <strong>{longDate(addDays(b.to_date, 1))}</strong>
                {b.close_clock_in ? '' : ' (clock-in stays open)'}
              </span>
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void call('DELETE', { id: b.id })}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          void call('POST', { from, to, title, close_clock_in: close, notify: tell })
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="break-from">First day of the break</Label>
          <Input id="break-from" type="date" required value={from} min={today} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="break-to">Last day of the break</Label>
          <Input id="break-to" type="date" required value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          {to && <p className="text-xs text-muted-foreground">They resume on {longDate(addDays(to, 1))}.</p>}
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="break-title">Name</Label>
          <Input id="break-title" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2">
          <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--brand))]" checked={close} onChange={(e) => setClose(e.target.checked)} />
          Close clock-in during the break (they can clock in again the day they resume)
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2">
          <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--brand))]" checked={tell} onChange={(e) => setTell(e.target.checked)} />
          Send everyone a notification now
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy || !to}>
            Set the break
          </Button>
        </div>
      </form>
      {message && <Alert variant={message.ok ? 'success' : 'destructive'}>{message.text}</Alert>}
    </Panel>
  )
}
