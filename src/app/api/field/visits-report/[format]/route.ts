import { createServerSupabase } from '@/lib/supabase/server'
import { ApiError, apiError, FIELD_ROLES, requireApiSession } from '@/lib/auth'
import { isExportFormat } from '@/lib/export/formats'
import { renderExport, type Sheet } from '@/lib/export/render'
import { byStore, parsePeriod, visitStore, type MyVisit } from '@/lib/visit-history'
import { duration } from '@/lib/movement'
import { formatLagos, lagosDateString, longDate } from '@/lib/utils'

export const maxDuration = 30

/**
 * A marketer's own report of the stores they visited in a month or a year
 * (optional: the same visits are always on My store visits). Only their own
 * rows: RLS and the user filter both say so.
 */
export async function GET(request: Request, ctx: { params: Promise<{ format: string }> }) {
  try {
    const session = await requireApiSession(FIELD_ROLES)
    const { format } = await ctx.params
    if (!isExportFormat(format) || format === 'docx') throw new ApiError('Unsupported export format', 400)
    const period = parsePeriod(new URL(request.url).searchParams.get('m'), lagosDateString())
    const supabase = await createServerSupabase()
    const { data, error } = await supabase
      .from('store_visit_detail')
      .select('id, visit_date, store_label, outlet_name, arrived_at, departed_at, minutes')
      .eq('user_id', session.userId)
      .gte('visit_date', period.from)
      .lte('visit_date', period.to)
      .order('visit_date')
      .order('arrived_at')
      .limit(5000)
    if (error) throw new ApiError('Your visits could not be loaded.', 400)
    const visits = (data ?? []) as MyVisit[]
    const stores = byStore(visits)

    const notes = [
      '## Stores visited',
      ...stores.map((s) => `• ${s.store}: ${s.visits} visit${s.visits === 1 ? '' : 's'}${s.minutes ? `, ${duration(s.minutes)} in the store` : ''}`),
    ].join('\n')

    const sheet: Sheet = {
      title: `Store visits: ${period.label}`,
      subtitle: `${session.profile.full_name} · ${visits.length} visit(s) · ${stores.length} store(s). From ${longDate(period.from)} to ${longDate(period.to)}. Times are Africa/Lagos.`,
      notes: visits.length ? notes : undefined,
      logo: true,
      wrap: true,
      sheetName: 'Store visits',
      columns: ['Date', 'Store', 'Checked in', 'Checked out', 'Time in store'],
      rows: visits.map((v) => ({
        values: [
          v.visit_date,
          visitStore(v),
          formatLagos(v.arrived_at, false),
          v.departed_at ? formatLagos(v.departed_at, false) : 'not checked out',
          v.departed_at ? duration(v.minutes) : '—',
        ],
      })),
      widths: { xlsx: [12, 34, 14, 16, 14], pdf: [70, 200, 70, 80, 70] },
      fileBase: `my-store-visits-${period.key}`,
    }
    return await renderExport(format, sheet)
  } catch (error) {
    return apiError(error)
  }
}
