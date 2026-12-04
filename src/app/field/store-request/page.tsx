import { FIELD_ROLES, requireSession } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'
import { SheetScreen, HeaderField, SectionHeader } from '@/components/field/screen'
import { StoreRequestForm, StoreRequestList, type StoreRequestRow } from '@/components/field/store-request-form'
import { Alert } from '@/components/ui/alert'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Add a store — Xtend' }

export default async function StoreRequestPage() {
  const session = await requireSession(FIELD_ROLES)
  const supabase = await createServerSupabase()
  const [{ data: enabled }, { data }] = await Promise.all([
    supabase.rpc('store_requests_enabled'),
    // RLS: your own requests only (migration 0121).
    supabase
      .from('store_requests')
      .select('id, name, address, status, decision_note, created_at')
      .eq('user_id', session.userId)
      .order('created_at', { ascending: false })
      .limit(40),
  ])
  const rows = (data ?? []) as StoreRequestRow[]
  const waiting = rows.filter((r) => r.status === 'pending').length

  return (
    <SheetScreen
      title="Add a store"
      back="/field/account"
      header={
        <>
          <HeaderField label="Name" value={session.profile.full_name} />
          <HeaderField label="Waiting for the office" value={waiting ? `${waiting} store${waiting === 1 ? '' : 's'}` : 'None'} />
        </>
      }
    >
      <div className="space-y-5">
        <section className="space-y-3">
          <SectionHeader title="Suggest a store" />
          {enabled === false ? (
            <Alert variant="info">Adding a store is not open right now. Ask your supervisor.</Alert>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Found a store that is not on Xtend? Send its Google Maps link, name and address. When the office
                approves it, it is added and put in your stores, and you get a message.
              </p>
              <StoreRequestForm />
            </>
          )}
        </section>
        <section className="space-y-3">
          <SectionHeader title="Your stores sent" />
          <StoreRequestList rows={rows} />
        </section>
      </div>
    </SheetScreen>
  )
}
