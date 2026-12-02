-- =====================================================================
-- XTEND migration 0120 — The live monitor
--
-- One page for "where is everybody, and are they all right", judged over
-- the last 15 minutes (the office can ask for 10 to 60):
--
--   * monitor_now(window): each person on shift (clocked in today, not
--     clocked out), with
--       state       location_off  the phone's location is switched off (0115)
--                   silent        nothing heard from the phone for the whole
--                                 window (phone off, no data, or app closed)
--                   moving        positions in the window spread 150 m or more
--                   still         heard, and within 150 m
--       at_store    the store they are checked in at, else the store whose
--                   area holds their last position, else null
--       data_off    uploads waiting, the phone said it was offline, or its
--                   movement arrived late (it was saved with no data)
--       hint        the likeliest reason, in words
--     plus last position, minutes since heard, battery, connection, uploads
--     waiting and when location went off;
--   * monitor_slots(date): the same judgement for each 15-minute block of
--     the day, from clock-in to clock-out (or now): off, silent, moving,
--     still, with the store they were at.
--
-- Admins see everyone; a supervisor their own team (as live_locations).
-- Nothing is written. Rerunnable.
-- =====================================================================

create or replace function public.monitor_now(p_window_minutes integer default 15)
returns table (
  user_id uuid, full_name text, phone text, role text, home_outlet text,
  clocked_in_at timestamptz, state text, at_store text, place text,
  last_lat double precision, last_lng double precision,
  last_heard_at timestamptz, minutes_since_heard integer, moved_m double precision,
  connection text, battery_pct smallint, charging boolean, queued integer,
  data_off boolean, location_off_since timestamptz, hint text
)
language sql stable security definer set search_path = public as $$
  with w as (select make_interval(mins => greatest(5, least(coalesce(p_window_minutes, 15), 60))) as win),
  today as (select (public.business_date()::timestamp at time zone 'Africa/Lagos') as starts),
  visible as (
    select p.id, p.full_name, p.phone, p.role::text as role, o.name as home_outlet
    from public.profiles p
    left join public.outlets o on o.id = p.outlet_id
    where p.is_active
      and public.is_field_role(p.role)
      and (public.is_admin() or public.supervises_user(p.id))
  ),
  opening as (
    select a.user_id, a.created_at, a.lat, a.lng
    from public.attendance a
    where a.attendance_date = public.business_date() and a.type = 'opening'
  ),
  closing as (
    select a.user_id from public.attendance a
    where a.attendance_date = public.business_date() and a.type = 'closing'
  ),
  last_ping as (
    select distinct on (p.user_id) p.user_id, p.created_at, p.lat, p.lng, p.place_name
    from public.location_pings p, today t
    where p.created_at >= t.starts
    order by p.user_id, p.created_at desc
  ),
  heard_ping as (
    select p.user_id, max(coalesce(p.received_at, p.created_at)) as at
    from public.location_pings p, today t
    where coalesce(p.received_at, p.created_at) >= t.starts
    group by p.user_id
  ),
  last_beacon as (
    select distinct on (b.user_id) b.user_id, b.received_at, b.connection, b.battery_pct, b.charging,
           b.outbox_count, b.offline_since
    from public.device_beacons b, today t
    where b.received_at >= t.starts
    order by b.user_id, b.received_at desc
  ),
  spread as (
    select p.user_id,
           max(public.distance_metres(f.lat, f.lng, p.lat, p.lng)) as moved,
           count(*) as n
    from public.location_pings p
    cross join w
    join lateral (
      select q.lat, q.lng from public.location_pings q
      where q.user_id = p.user_id and q.created_at >= now() - w.win
      order by q.created_at limit 1
    ) f on true
    where p.created_at >= now() - w.win
    group by p.user_id
  ),
  late_offline as (
    select distinct p.user_id
    from public.location_pings p cross join w
    where p.offline and coalesce(p.received_at, p.created_at) >= now() - w.win
  ),
  open_spell as (
    select z.user_id, min(z.started_at) as since
    from public.location_off_spells z where z.ended_at is null group by z.user_id
  ),
  open_visit as (
    select distinct on (v.user_id) v.user_id, coalesce(o.name, v.arrived_place_name) as store
    from public.store_visits v left join public.outlets o on o.id = v.outlet_id
    where v.status = 'open'
    order by v.user_id, v.arrived_at desc
  ),
  base as (
    select v.id, v.full_name, v.phone, v.role, v.home_outlet, op.created_at as clocked_in_at,
           coalesce(lp.lat, op.lat) as lat, coalesce(lp.lng, op.lng) as lng, lp.place_name,
           greatest(hp.at, lb.received_at, op.created_at) as heard,
           coalesce(sp.moved, 0) as moved,
           lb.connection, lb.battery_pct, lb.charging, lb.outbox_count, lb.offline_since,
           (lo.user_id is not null) as late_off,
           os.since as off_since, ov.store as visit_store
    from visible v
    join opening op on op.user_id = v.id
    left join last_ping lp on lp.user_id = v.id
    left join heard_ping hp on hp.user_id = v.id
    left join last_beacon lb on lb.user_id = v.id
    left join spread sp on sp.user_id = v.id
    left join late_offline lo on lo.user_id = v.id
    left join open_spell os on os.user_id = v.id
    left join open_visit ov on ov.user_id = v.id
    where not exists (select 1 from closing c where c.user_id = v.id)
  )
  select b.id, b.full_name, b.phone, b.role, b.home_outlet, b.clocked_in_at,
         case when b.off_since is not null then 'location_off'
              when b.heard < now() - w.win then 'silent'
              when b.moved >= 150 then 'moving'
              else 'still' end,
         coalesce(b.visit_store, (select o.name from public.outlets o where o.id = public.outlet_containing(b.lat, b.lng))),
         b.place_name, b.lat, b.lng, b.heard,
         (extract(epoch from (now() - b.heard)) / 60)::int,
         b.moved, b.connection, b.battery_pct, b.charging, coalesce(b.outbox_count, 0),
         (coalesce(b.outbox_count, 0) > 0 or b.offline_since is not null or coalesce(b.connection = 'offline', false) or b.late_off),
         b.off_since,
         case when b.off_since is not null then 'Location is switched off on the phone'
              when b.heard < now() - w.win and b.battery_pct <= 5 and b.charging is not true then 'The battery was almost flat when last heard'
              when b.heard < now() - w.win and (b.offline_since is not null or b.connection = 'offline') then 'Data was off when last heard'
              when b.heard < now() - w.win then 'Phone off, no data, or the app is closed'
              when coalesce(b.outbox_count, 0) > 0 then 'Data is off: ' || b.outbox_count || ' upload' || case when b.outbox_count = 1 then '' else 's' end || ' waiting'
              when b.late_off then 'Data was off a while ago; its movement has just arrived'
              else null end
  from base b cross join w
  order by b.full_name;
$$;
revoke all on function public.monitor_now(integer) from public, anon;
grant execute on function public.monitor_now(integer) to authenticated;

create or replace function public.monitor_slots(p_date date default null)
returns table (user_id uuid, slot_start timestamptz, state text, at_store text)
language sql stable security definer set search_path = public as $$
  with day as (select coalesce(p_date, public.business_date()) as d),
  visible as (
    select p.id from public.profiles p
    where p.is_active and public.is_field_role(p.role) and (public.is_admin() or public.supervises_user(p.id))
  ),
  span as (
    select v.id as uid,
           to_timestamp(floor(extract(epoch from min(a.created_at) filter (where a.type = 'opening')) / 900) * 900) as s,
           least(coalesce(min(a.created_at) filter (where a.type = 'closing'), now()), now()) as e
    from visible v
    join public.attendance a on a.user_id = v.id and a.attendance_date = (select d from day)
    group by v.id
    having min(a.created_at) filter (where a.type = 'opening') is not null
  ),
  slots as (
    select sp.uid, g as s from span sp, lateral generate_series(sp.s, sp.e, interval '15 minutes') g
  )
  select sl.uid, sl.s,
         case
           when exists (select 1 from public.location_off_spells z
                        where z.user_id = sl.uid and z.started_at < sl.s + interval '15 minutes'
                          and coalesce(z.ended_at, now()) > sl.s) then 'off'
           when coalesce(pg.n, 0) = 0 and not heard.any then 'silent'
           when coalesce(pg.spread, 0) >= 100 then 'moving'
           else 'still'
         end,
         case when pg.lat is null then null
              else (select o.name from public.outlets o where o.id = public.outlet_containing(pg.lat, pg.lng)) end
  from slots sl
  left join lateral (
    select count(*) as n,
           max(public.distance_metres(f.lat, f.lng, p.lat, p.lng)) as spread,
           (array_agg(p.lat order by p.created_at desc))[1] as lat,
           (array_agg(p.lng order by p.created_at desc))[1] as lng
    from public.location_pings p
    join lateral (
      select q.lat, q.lng from public.location_pings q
      where q.user_id = sl.uid and q.created_at >= sl.s and q.created_at < sl.s + interval '15 minutes'
      order by q.created_at limit 1
    ) f on true
    where p.user_id = sl.uid and p.created_at >= sl.s and p.created_at < sl.s + interval '15 minutes'
  ) pg on true
  cross join lateral (
    select (exists (select 1 from public.location_pings p
                    where p.user_id = sl.uid and coalesce(p.received_at, p.created_at) >= sl.s
                      and coalesce(p.received_at, p.created_at) < sl.s + interval '15 minutes')
         or exists (select 1 from public.device_beacons b
                    where b.user_id = sl.uid and b.received_at >= sl.s and b.received_at < sl.s + interval '15 minutes')) as any
  ) heard
  order by sl.uid, sl.s;
$$;
revoke all on function public.monitor_slots(date) from public, anon;
grant execute on function public.monitor_slots(date) to authenticated;

select 'Live monitor (0120) installed' as result;
