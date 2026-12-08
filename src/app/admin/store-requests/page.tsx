import { MapPinned } from 'lucide-react'
import { EmptyState, PageHeader, Panel } from '@/components/admin/page-kit'
import { RequestCard, StoreRequestsSwitch, type AdminStoreRequest } from '@/components/admin/store-requests-panel'
import { Badge } from '@/components/ui/badge'
import { requireSession } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { formatLagos } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Store requests — Xtend' }

type Row = Omit<AdminStoreRequest, 'person'> & { user: { full_name: string } | { full_name: string }[] | null }

export default async function StoreRequestsPage() {
  const session = await requireSession(['admin', 'supervisor'])
  const isAdmin = session.profile.role === 'admin'
  const supabase = await createServerSupabase()
  const [{ data, error }, { data: setting }] = await Promise.all([
    supabase
      .from('store_requests')
      .select('id, name, address, map_link, lat, lng, status, decision_note, already_added, created_at, decided_at, user:profiles!store_requests_user_id_fkey(full_name)')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase.from('system_settings').select('store_requests_on').maybeSingle<{ store_requests_on: boolean }>(),
  ])
  const rows: AdminStoreRequest[] = ((data ?? []) as unknown as Row[]).map(({ user, ...r }) => ({
    ...r,
    person: (Array.isArray(user) ? user[0]?.full_name : user?.full_name) ?? 'Someone',
  }))
  const waiting = rows.filter((r) => r.status === 'pending').reverse()
  const answered = rows.filter((r) => r.status !== 'pending')

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Stores"
        title="Store requests"
        note="Stores that merchandisers and marketers found and sent from their phones. Approve one and it is added to Outlets and allocated to the person who sent it. Supervisors answer the requests of their own team."
      />

      {isAdmin && (
        <Panel icon={MapPinned} title="Switch" note="Turn it off to stop staff sending new stores. Requests already sent can still be answered.">
          <StoreRequestsSwitch on={setting ? setting.store_requests_on : null} />
        </Panel>
      )}

      {error && <p className="text-sm text-destructive">The requests could not load. Run migration 0121 in Supabase, then refresh.</p>}

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Waiting for you ({waiting.length})</h2>
        {waiting.length === 0 ? (
          <EmptyState icon={MapPinned}>No store is waiting for an answer.</EmptyState>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {waiting.map((r) => (
              <RequestCard key={r.id} r={r} />
            ))}
          </ul>
        )}
      </section>

      {answered.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Answered</h2>
          <ul className="grid gap-2 lg:grid-cols-2">
            {answered.map((r) => (
              <li key={r.id} className="surface min-w-0 space-y-1 p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 font-semibold">{r.name}</p>
                  <Badge variant={r.status === 'approved' ? 'success' : 'destructive'}>{r.status === 'approved' ? 'Approved' : 'Declined'}</Badge>
                </div>
                <p className="text-muted-foreground">
                  {r.person} · {r.decided_at ? formatLagos(r.decided_at) : ''}
                  {r.already_added ? ' · store was already added, so they were allocated to it' : ''}
                </p>
                {r.decision_note && <p>{r.decision_note}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
