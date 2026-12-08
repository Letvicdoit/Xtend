'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  LayoutDashboard,
  MapPin,
  MessageSquareText,
  MessagesSquare,
  Radio,
  Siren,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { supabase } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

interface TourStep {
  icon: LucideIcon
  title: string
  /** Where it is in the menu on the left. */
  where: string
  text: string
}

const STEPS: TourStep[] = [
  {
    icon: LayoutDashboard,
    title: 'Welcome to Xtend',
    where: 'This is your dashboard',
    text: 'A quick look at what is where. It takes about a minute. You only see your own team, and you can skip this at any time.',
  },
  {
    icon: LayoutDashboard,
    title: 'Overview',
    where: 'Menu: Overview',
    text: 'The day at a glance: who has clocked in, who is late, and what needs your attention. Open it first thing in the morning.',
  },
  {
    icon: ClipboardList,
    title: 'Attendance',
    where: 'Menu: Attendance',
    text: 'Who came, when and where, day by day. Tap a name for their whole day, with photos. People who have not clocked in are listed at the bottom, with a button to call them.',
  },
  {
    icon: Radio,
    title: 'Live monitor and Movement',
    where: 'Menu: Attendance, Live monitor and Movement',
    text: 'Live monitor shows who is where right now. Movement shows the route a person took on a day.',
  },
  {
    icon: MapPin,
    title: 'Store visits and Marketer reports',
    where: 'Menu: Attendance, Store visits and Marketer reports',
    text: 'Which stores your marketers checked in and out of, with photos, and the reports they wrote for each store.',
  },
  {
    icon: Siren,
    title: 'Alerts',
    where: 'Menu: Attendance, Alerts (and the bell at the top)',
    text: 'Late clock-ins, early clock-outs and anything suspicious. The bell and the red number tell you when something is waiting.',
  },
  {
    icon: MessagesSquare,
    title: 'Messages',
    where: 'Menu: Attendance, Messages',
    text: 'Write to the people on your team and read their replies. They get a notification on their phone.',
  },
  {
    icon: Users,
    title: 'Staff and Store allocation',
    where: 'Menu: People, Staff and Store allocation',
    text: 'See the people on your team and which stores they work in. Allocate stores to the people who visit them.',
  },
  {
    icon: CalendarCheck,
    title: 'Schedules and Leave',
    where: 'Menu: People, Schedules and Leave',
    text: 'Working days and days off, and requests for leave. Approved leave is not counted as absent.',
  },
  {
    icon: MessageSquareText,
    title: 'Ask Xtend',
    where: 'Menu: Overview, Ask Xtend (and the button at the bottom right)',
    text: 'Type a question in plain words, such as who was late this week, and Xtend answers from your team’s records.',
  },
  {
    icon: BookOpen,
    title: 'You are ready',
    where: 'Menu: Overview, Guide',
    text: 'The Guide in the menu explains everything again, step by step. You can fold any section on a page with the small arrow beside its heading.',
  },
]

/**
 * Shown to a supervisor on their first sign-in: what each part of the
 * dashboard is for, one step at a time, with Next, Back and Skip. Finishing
 * or skipping both mark the walkthrough done (finish_onboarding, 037), so it
 * shows once.
 */
export function SupervisorTour({ name }: { name: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(true)
  const [index, setIndex] = useState(0)
  const [saving, setSaving] = useState(false)
  const next = useRef<HTMLButtonElement | null>(null)
  const step = STEPS[index]
  const last = index === STEPS.length - 1
  const first = (name.split(/\s+/)[0] ?? name).trim()

  async function close() {
    setSaving(true)
    // If this fails (no signal) the tour simply shows again next time.
    await supabase().rpc('finish_onboarding').then(() => undefined, () => undefined)
    setOpen(false)
    setSaving(false)
    router.refresh()
  }

  useEffect(() => {
    next.current?.focus()
  }, [index])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') void close()
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(STEPS.length - 1, i + 1))
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!open) return null
  const Icon = step.icon

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-card p-5 shadow-2xl sm:p-6">
        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-1" aria-label={`Step ${index + 1} of ${STEPS.length}`}>
            {STEPS.map((s, i) => (
              <span key={s.title} className={cn('h-1.5 flex-1 rounded-full', i <= index ? 'bg-brand' : 'bg-border')} />
            ))}
          </div>
          <button
            type="button"
            aria-label="Skip the tour"
            onClick={() => void close()}
            disabled={saving}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div key={index} className="animate-fade-up pt-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-tint text-brand">
            <Icon className="h-6 w-6" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-brand">{step.where}</p>
          <h2 id="tour-title" className="mt-1 text-2xl font-extrabold tracking-tight">
            {index === 0 && first ? `Welcome, ${first}` : step.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
        </div>

        <div className="mt-6 flex items-center gap-2">
          {index > 0 ? (
            <button
              type="button"
              onClick={() => setIndex((i) => i - 1)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void close()}
              disabled={saving}
              className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted"
            >
              Skip
            </button>
          )}
          <span className="flex-1 text-center text-xs tabular-nums text-muted-foreground">
            {index + 1} of {STEPS.length}
          </span>
          {index > 0 && !last && (
            <button
              type="button"
              onClick={() => void close()}
              disabled={saving}
              className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted"
            >
              Skip
            </button>
          )}
          <button
            ref={next}
            type="button"
            disabled={saving}
            onClick={() => (last ? void close() : setIndex((i) => i + 1))}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-bold text-primary-foreground"
          >
            {last ? 'Start' : 'Next'} {!last && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  )
}
