import { clockOutOpensAt, tooEarlyToClockOut } from '@/lib/clock-out-time'

/**
 * "Check out before you leave" (2026-11-26): the phone's tracker is told
 * which store visit is open, with where it is and how big its area is, and
 * rings an alarm when the person steps outside it without checking out.
 * Pure, so scripts/check-visit-leave.ts can test it; the phones use the
 * same rule (ShiftTrackerService.java, ShiftTracker.swift).
 */

export interface OpenVisitRow {
  id: string
  outlet_lat: number | null
  outlet_lng: number | null
  outlet_radius_m: number | null
  arrived_lat: number | null
  arrived_lng: number | null
  arrived_place_name: string | null
  outlets: { name: string } | { name: string }[] | null
}

/** A visit at a place that is not a store is watched around where they checked in. */
export const PLACE_RADIUS_M = 150

/**
 * What the phone watches: a store visit that is open ('visit'), or, once
 * they may clock out, the store they clocked in at ('shift', 2026-12-10).
 * title and body are the words of the alarm; an older phone app ignores
 * them and uses "Check out before you leave" with the name.
 */
export interface PhoneWatch {
  id: string
  name: string
  lat: number
  lng: number
  radius_m: number
  kind: 'visit' | 'shift'
  title: string
  body: string
}

export function openVisitForPhone(row: OpenVisitRow | null): PhoneWatch | null {
  if (!row) return null
  const outlet = Array.isArray(row.outlets) ? row.outlets[0] : row.outlets
  const atStore = row.outlet_lat != null && row.outlet_lng != null
  const lat = atStore ? row.outlet_lat : row.arrived_lat
  const lng = atStore ? row.outlet_lng : row.arrived_lng
  if (lat == null || lng == null) return null
  const name = outlet?.name ?? row.arrived_place_name ?? 'the store'
  return {
    id: row.id,
    name,
    lat,
    lng,
    radius_m: atStore ? (row.outlet_radius_m ?? PLACE_RADIUS_M) : PLACE_RADIUS_M,
    kind: 'visit',
    title: LEAVE_ALARM.title,
    body: leaveAlarmBody(name),
  }
}

/** Today's clock-in, with its store's spot and area. */
export interface ClockInRow {
  id: string
  outlet_name: string | null
  outlet_lat: number | null
  outlet_lng: number | null
  outlet_radius_m: number | null
}

/** The alarm for "I may clock out, and I am walking away from my store". */
export const SHIFT_ALARM = {
  title: 'Clock out before you go',
  start: 'You are leaving ',
  end: ' and have not clocked out. Go back and clock out.',
} as const

export function shiftAlarmBody(store: string) {
  return `${SHIFT_ALARM.start}${store}${SHIFT_ALARM.end}`
}

/**
 * Once they may clock out (their "can clock out from" time, or 15 minutes
 * before the end of their day), the store they clocked in at is watched:
 * stepping outside it rings "Clock out before you go". Before that time,
 * with no clock-in, or at a clock-in with no store position, nothing.
 */
export function shiftWatchForPhone(input: {
  clockIn: ClockInRow | null
  shiftEnd: string | null | undefined
  clockOutFrom: string | null | undefined
  /** The business day (YYYY-MM-DD) of the clock-in. */
  date: string
  now?: number
}): PhoneWatch | null {
  const { clockIn } = input
  if (!clockIn || clockIn.outlet_lat == null || clockIn.outlet_lng == null) return null
  const opens = clockOutOpensAt(input.shiftEnd, input.clockOutFrom)
  // Hours unknown: no way to say when the day ends, so no alarm.
  if (!opens || tooEarlyToClockOut(opens, input.date, input.now ?? Date.now())) return null
  const name = clockIn.outlet_name ?? 'your store'
  return {
    id: clockIn.id,
    name,
    lat: clockIn.outlet_lat,
    lng: clockIn.outlet_lng,
    radius_m: clockIn.outlet_radius_m ?? PLACE_RADIUS_M,
    kind: 'shift',
    title: SHIFT_ALARM.title,
    body: shiftAlarmBody(name),
  }
}

/**
 * Outside the store's area: further than its radius plus the phone's
 * accuracy (up to 50 m), so a rough reading inside does not ring. A reading
 * rougher than 100 m says nothing either way.
 */
export function leftTheStore(distanceM: number, radiusM: number, accuracyM: number): boolean | null {
  if (!(accuracyM >= 0) || accuracyM > 100) return null
  return distanceM > radiusM + Math.min(accuracyM, 50)
}

/** The alarm on the phone (Android and iPhone use these words). */
export const LEAVE_ALARM = {
  title: 'Check out before you leave',
  /** Followed by the store's name, then LEAVE_ALARM.end. */
  start: 'You are leaving ',
  end: ' without checking out. Go back and check out there.',
} as const

export function leaveAlarmBody(store: string) {
  return `${LEAVE_ALARM.start}${store}${LEAVE_ALARM.end}`
}
