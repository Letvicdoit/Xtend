// Helpers for the live monitor (0120). The judging is in Postgres
// (monitor_now, monitor_slots); this only words and colours it.

export interface MonitorRow {
  user_id: string
  full_name: string
  phone: string | null
  role: string
  home_outlet: string | null
  clocked_in_at: string
  state: 'moving' | 'still' | 'silent' | 'location_off'
  at_store: string | null
  place: string | null
  last_lat: number | null
  last_lng: number | null
  last_heard_at: string | null
  minutes_since_heard: number | null
  moved_m: number | null
  connection: string | null
  battery_pct: number | null
  charging: boolean | null
  queued: number
  data_off: boolean
  location_off_since: string | null
  hint: string | null
}

export interface Block {
  user_id: string
  slot_start: string
  state: 'off' | 'silent' | 'moving' | 'still'
  at_store: string | null
}

export const MONITOR_STATES = ['moving', 'still', 'silent', 'location_off'] as const
export const WINDOW_CHOICES = [10, 15, 30] as const

const LABEL: Record<string, string> = {
  all: 'Everyone',
  moving: 'On the move',
  still: 'Still',
  silent: 'Not heard',
  location_off: 'Location off',
}

export function stateLabel(state: string): string {
  return LABEL[state] ?? state
}

/** The window asked for (10, 15 or 30 minutes); 15 when anything else. */
export function windowFrom(value: string | undefined): number {
  const n = Number(value)
  return (WINDOW_CHOICES as readonly number[]).includes(n) ? n : 15
}

/** "just now", "12 min ago", "2 h 5 min ago". */
export function ago(minutes: number | null | undefined): string {
  if (minutes == null) return 'Not known'
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} h ${m} min ago` : `${h} h ago`
}

/** The colour of one 15-minute block. */
export function blockClass(b: { state: string; at_store: string | null }): string {
  if (b.state === 'off') return 'bg-destructive'
  if (b.state === 'silent') return 'bg-warning'
  if (b.state === 'moving') return 'bg-brand'
  return b.at_store ? 'bg-success' : 'bg-muted-foreground/40'
}

/** The words shown when pointing at a block. */
export function blockTitle(b: Block): string {
  const time = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(b.slot_start))
  const what =
    b.state === 'off' ? 'Location off' : b.state === 'silent' ? 'Not heard' : b.state === 'moving' ? 'On the move' : b.at_store ? `At ${b.at_store}` : 'Still, away'
  return `${time}: ${what}`
}
