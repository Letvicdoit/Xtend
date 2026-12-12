'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Store, X } from 'lucide-react'
import { supabase } from '@/lib/supabase/client'

export type StoreAnswer = { id: string; name: string; status: string; decision_note: string | null }

/** Tells staff their suggested store was approved (or not added) until they close it (0129). */
export function StoreAnswerBanner({ answers }: { answers: StoreAnswer[] }) {
  const [gone, setGone] = useState(false)
  if (gone || answers.length === 0) return null

  function close() {
    setGone(true)
    void supabase().rpc('mark_store_answers_seen')
  }

  return (
    <div className="mb-4 space-y-2">
      {answers.map((a) => {
        const ok = a.status === 'approved'
        return (
          <div key={a.id} className="brand-surface flex items-center gap-3 p-4 shadow-lift">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              {ok ? <CheckCircle2 className="h-5 w-5" /> : <Store className="h-5 w-5" />}
            </span>
            <Link href="/field/store-request" className="min-w-0 flex-1">
              <span className="block text-sm font-bold">
                {ok ? 'Your store was approved' : 'Your store was not added'}
              </span>
              <span className="block truncate text-xs text-white/85">
                {ok ? `${a.name} is now on Xtend and in your stores.` : `${a.name}${a.decision_note ? `: ${a.decision_note}` : ''}`}
              </span>
            </Link>
            <button type="button" onClick={close} aria-label="Close" className="shrink-0 rounded-full p-1.5 active:bg-white/15">
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
