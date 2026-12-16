'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bot, ImagePlus, MessagesSquare, Send, ShieldQuestion, Sparkles, X } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { cn } from '@/lib/utils'

type Msg = { id: number; from: 'me' | 'helper'; text: string; shot?: string }
type Shot = { media_type: 'image/jpeg'; data: string; preview: string }

const IDEAS = [
  'My clock-in is not working',
  'It says I am off site',
  'The app is stuck or blank',
]

/** Shrinks a screenshot to a small JPEG the helper can read (about 100 to 300 KB). */
async function shrink(file: File): Promise<Shot> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const url = canvas.toDataURL('image/jpeg', 0.8)
  return { media_type: 'image/jpeg', data: url.split(',')[1] ?? '', preview: url }
}

/**
 * "Ask me": the staff helper as a chat above the menu. They type (or tap an
 * idea), may attach a screenshot of the app to be diagnosed, and when the
 * helper cannot sort it out it passes it to the office and their supervisor.
 * It rides on the same support threads as Message support.
 */
export function HelperChat() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [shot, setShot] = useState<Shot | null>(null)
  const [thread, setThread] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [passedOn, setPassedOn] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const counter = useRef(0)

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [msgs, busy, open])

  // The Message support screen is the same thing in full.
  if (pathname.startsWith('/field/support')) return null

  function add(m: Omit<Msg, 'id'>) {
    setMsgs((x) => [...x, { ...m, id: ++counter.current }])
  }

  async function pick(f: File | undefined) {
    if (!f) return
    setError(null)
    try {
      setShot(await shrink(f))
    } catch {
      setError('That picture could not be opened. Try another screenshot.')
    }
  }

  async function send(said?: string) {
    const body = (said ?? text).trim() || (shot ? 'Please look at my screenshot.' : '')
    if (body.length < 2 || busy) return
    setBusy(true)
    setError(null)
    const sentShot = shot
    add({ from: 'me', text: body, shot: sentShot?.preview })
    setText('')
    setShot(null)
    try {
      const payload = { body, ...(sentShot ? { image: { media_type: sentShot.media_type, data: sentShot.data } } : {}) }
      const res = await fetch(thread ? `/api/support/${thread}/message` : '/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; thread_id?: string; reply?: string | null; escalated?: boolean }
      if (!res.ok) throw new Error(data.error ?? 'Your message could not be sent. Try again.')
      if (data.thread_id) setThread(data.thread_id)
      if (data.reply) add({ from: 'helper', text: data.reply })
      else add({ from: 'helper', text: 'The office has your message. Their reply will show under You, then Message support.' })
      if (data.escalated) setPassedOn(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Your message could not be sent. Try again.')
    } finally {
      setBusy(false)
    }
  }

  function restart() {
    setMsgs([])
    setThread(null)
    setPassedOn(false)
    setError(null)
    setShot(null)
    setText('')
  }

  return (
    <>
      {!open && (
        // Held inside the app's column (max-w-md, like the menu), so on a wide
        // screen it sits at the app's edge, not the window's.
        <div className="pointer-events-none fixed inset-x-0 z-30 mx-auto flex w-full max-w-md justify-end px-4 bottom-[calc(6.25rem+env(safe-area-inset-bottom,0px))]">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Ask me if you need help"
            title="Ask me"
            className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white shadow-lift transition-transform active:scale-95"
          >
            <Sparkles className="h-6 w-6" />
          </button>
        </div>
      )}

      {open && (
        <div role="dialog" aria-modal="true" aria-label="Xtend helper" className="fixed inset-0 z-40 flex items-end justify-center bg-black/40">
          <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-background shadow-lift">
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-tint text-brand">
                <Bot className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">Xtend helper</p>
                <p className="text-xs text-muted-foreground">Ask me if you need something</p>
              </div>
              {msgs.length > 0 && (
                <button type="button" onClick={restart} className="text-xs font-semibold text-brand">
                  New chat
                </button>
              )}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-2 hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {msgs.length === 0 && (
                <div className="space-y-3">
                  <div className="max-w-[88%] rounded-2xl bg-tint px-3 py-2 text-sm">
                    Hello! I can help with clocking in, store check-ins, your location, reports and anything else in the app. You can
                    also attach a screenshot of what you see, and I will tell you what is wrong and what to do.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {IDEAS.map((i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => void send(i)}
                        className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:border-brand hover:bg-tint"
                      >
                        {i}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {msgs.map((m) => (
                <div key={m.id} className={cn('flex', m.from === 'me' ? 'justify-end' : 'justify-start')}>
                  <div className={cn('max-w-[88%] rounded-2xl px-3 py-2 text-sm', m.from === 'me' ? 'bg-brand text-white' : 'bg-tint text-foreground')}>
                    {m.shot && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.shot} alt="Your screenshot" className="mb-1.5 max-h-40 rounded-xl" />
                    )}
                    <span className="whitespace-pre-wrap break-words">{m.text}</span>
                  </div>
                </div>
              ))}

              {busy && <p className="text-xs text-muted-foreground">The helper is reading…</p>}

              {passedOn && (
                <div className="space-y-2 rounded-2xl border border-border bg-card p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold">
                    <ShieldQuestion className="h-4 w-4 text-brand" />
                    Passed to the office and your supervisor
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link href="/field/messages" onClick={() => setOpen(false)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold hover:bg-tint">
                      <MessagesSquare className="h-4 w-4" /> Message my supervisor
                    </Link>
                    <Link href="/field/support" onClick={() => setOpen(false)} className="inline-flex h-9 items-center rounded-full border border-border px-3 text-xs font-semibold hover:bg-tint">
                      See the office&apos;s reply
                    </Link>
                  </div>
                </div>
              )}
              <div ref={end} />
            </div>

            <div className="space-y-2 border-t border-border px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-3">
              {error && <Alert variant="destructive">{error}</Alert>}
              {shot && (
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={shot.preview} alt="Screenshot to send" className="h-14 w-14 rounded-xl object-cover" />
                  <button type="button" onClick={() => setShot(null)} className="text-xs font-semibold text-destructive">
                    Remove
                  </button>
                </div>
              )}
              <div className="flex items-end gap-2">
                <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
                <button
                  type="button"
                  onClick={() => file.current?.click()}
                  aria-label="Attach a screenshot"
                  disabled={busy}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border bg-card hover:bg-tint"
                >
                  <ImagePlus className="h-5 w-5" />
                </button>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={1}
                  maxLength={4000}
                  placeholder="Type what is wrong…"
                  className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl border border-border bg-card px-3 py-2.5 text-sm outline-none focus:border-brand"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void send()
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={busy || (!text.trim() && !shot)}
                  aria-label="Send"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand text-white disabled:opacity-50"
                >
                  <Send className="h-5 w-5" />
                </button>
              </div>
              <p className="text-[0.6875rem] text-muted-foreground">
                To send a screenshot: take it with your phone&apos;s buttons, tap the picture button, choose it.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
