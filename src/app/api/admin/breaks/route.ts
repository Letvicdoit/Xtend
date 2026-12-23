import { z } from 'zod'
import { createServerSupabase } from '@/lib/supabase/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { apiError, requireApiSession, dbErrorMessage } from '@/lib/auth'
import { notifyUsers } from '@/lib/notify'
import { addDays, longDate } from '@/lib/utils'

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick real dates')

const setSchema = z.object({
  from: date,
  to: date,
  title: z.string().trim().max(80, 'Keep the title to 80 characters').default('Holiday break'),
  close_clock_in: z.boolean().default(true),
  notify: z.boolean().default(true),
})

/**
 * Sets a company break (0138): every merchandiser and marketer is on break
 * between the two dates, their calendars say so and the app tells them the
 * day they resume. The database checks the caller is an admin and audits it.
 */
export async function POST(request: Request) {
  try {
    await requireApiSession(['admin'])
    const parsed = setSchema.safeParse(await request.json())
    if (!parsed.success) {
      return Response.json({ error: parsed.error.issues[0]?.message ?? 'Check the break' }, { status: 400 })
    }
    const { from, to, title, close_clock_in, notify } = parsed.data
    const supabase = await createServerSupabase()
    const { data, error } = await supabase.rpc('set_company_break', {
      p_from: from,
      p_to: to,
      p_title: title || 'Holiday break',
      p_close: close_clock_in,
    })
    if (error) return Response.json({ error: dbErrorMessage(error) }, { status: 400 })

    let told = 0
    if (notify) {
      const { data: staff } = await createAdminSupabase()
        .from('profiles')
        .select('id')
        .in('role', ['merchandiser', 'marketer'])
        .eq('is_active', true)
      const ids = ((staff ?? []) as { id: string }[]).map((p) => p.id)
      if (ids.length) {
        await notifyUsers(ids, {
          title: title || 'Holiday break',
          body: `${longDate(from)} to ${longDate(to)}. You resume on ${longDate(addDays(to, 1))}.`,
          url: '/field',
          detail: { kind: 'company_break', system: true },
        })
        told = ids.length
      }
    }
    return Response.json({ id: data as string, told }, { status: 201 })
  } catch (error) {
    return apiError(error)
  }
}

/** Ends a break early or removes one set by mistake. */
export async function DELETE(request: Request) {
  try {
    await requireApiSession(['admin'])
    const parsed = z.object({ id: z.string().guid() }).safeParse(await request.json())
    if (!parsed.success) return Response.json({ error: 'Which break?' }, { status: 400 })
    const supabase = await createServerSupabase()
    const { error } = await supabase.rpc('remove_company_break', { p_id: parsed.data.id })
    if (error) return Response.json({ error: dbErrorMessage(error) }, { status: 400 })
    return Response.json({ removed: true })
  } catch (error) {
    return apiError(error)
  }
}
