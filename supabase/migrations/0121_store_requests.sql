-- =====================================================================
-- XTEND migration 0121 — Staff suggest a store; the admin approves it
--
-- A merchandiser or marketer finds a store that is not on Xtend yet. From
-- their phone they send its Google Maps link, its name and its address.
-- The admin sees it on "Store requests" and approves or declines it:
--
--   * approved: the store is added (at the link's position, with the usual
--     150 m area unless the admin picks another) and allocated to the person
--     who sent it, in one step. If a store with that name is already added
--     (spacing, capitals and punctuation ignored) it is not added twice: the
--     person is allocated to the existing one;
--   * declined: nothing is added; the person is told, with the admin's note;
--   * the admin switches the whole feature on or off
--     (system_settings.store_requests_on, default on). Off: the phone no
--     longer offers it and new requests are refused; requests already sent
--     can still be answered.
--
--   * store_requests: one row per suggestion. Staff read their own, an admin
--     all of them, a supervisor their team's. Nobody writes it directly;
--   * submit_store_request(...): the phone's server route calls it after
--     reading the link (at most 5 waiting per person);
--   * decide_store_request(id, approve, note, radius): admins only;
--   * set_store_requests_on(on): admins only; store_requests_enabled(): anyone
--     signed in can ask whether it is on.
--
-- The test-run reset (0066) clears the requests with the stores.
-- Rerunnable.
-- =====================================================================

alter table public.system_settings add column if not exists store_requests_on boolean not null default true;
comment on column public.system_settings.store_requests_on is
  'On: merchandisers and marketers can suggest a store with a Google Maps link, for an admin to approve (0121).';

create table if not exists public.store_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  name          text not null check (length(name) between 2 and 160),
  address       text not null check (length(address) between 3 and 400),
  map_link      text check (map_link is null or length(map_link) <= 2000),
  lat           double precision not null check (lat between -90 and 90),
  lng           double precision not null check (lng between -180 and 180),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  outlet_id     uuid references public.outlets(id) on delete set null,
  already_added boolean not null default false,
  decision_note text check (decision_note is null or length(decision_note) <= 400),
  decided_by    uuid references public.profiles(id) on delete set null,
  decided_at    timestamptz,
  created_at    timestamptz not null default now(),
  check (public.text_is_clean(name) and public.text_is_clean(address))
);
create index if not exists store_requests_by_person on public.store_requests (user_id, created_at desc);
create index if not exists store_requests_waiting on public.store_requests (created_at) where status = 'pending';
alter table public.store_requests enable row level security;
revoke all on public.store_requests from anon, authenticated;
grant select on public.store_requests to authenticated;
drop policy if exists store_requests_read on public.store_requests;
create policy store_requests_read on public.store_requests
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin() or public.supervises_user(user_id));

-- Letters and numbers only, so "Just Rite - Ogba" and "justriteogba" match.
create or replace function public.store_name_key(p_name text)
returns text language sql immutable as $$
  select regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', '', 'g')
$$;

create or replace function public.store_requests_enabled()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select s.store_requests_on from public.system_settings s where s.id), true)
$$;
revoke all on function public.store_requests_enabled() from public, anon;
grant execute on function public.store_requests_enabled() to authenticated;

-- From the phone's server route, with the position already read from the link.
create or replace function public.submit_store_request(
  p_name text, p_address text, p_link text, p_lat double precision, p_lng double precision
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  nm text := btrim(coalesce(p_name, ''));
  ad text := btrim(coalesce(p_address, ''));
  new_id uuid;
begin
  if me is null or not exists (
    select 1 from public.profiles p where p.id = me and p.is_active and public.is_field_role(p.role)
  ) then
    raise exception 'Only field staff can suggest a store';
  end if;
  if not public.store_requests_enabled() then
    raise exception 'Suggesting a store is switched off right now';
  end if;
  if length(nm) < 2 or length(nm) > 160 then
    raise exception 'Type the store''s name';
  end if;
  if length(ad) < 3 or length(ad) > 400 then
    raise exception 'Type the store''s address';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'The map link did not give a position';
  end if;
  if (select count(*) from public.store_requests r where r.user_id = me and r.status = 'pending') >= 5 then
    raise exception 'You already have 5 stores waiting for the office. Wait for an answer first';
  end if;
  if exists (select 1 from public.store_requests r
             where r.user_id = me and r.status = 'pending'
               and public.store_name_key(r.name) = public.store_name_key(nm)) then
    raise exception 'You already sent that store. The office has not answered yet';
  end if;
  insert into public.store_requests (user_id, name, address, map_link, lat, lng)
  values (me, nm, ad, left(p_link, 2000), p_lat, p_lng)
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.submit_store_request(text, text, text, double precision, double precision) from public, anon;
grant execute on function public.submit_store_request(text, text, text, double precision, double precision) to authenticated;

-- The admin's answer. Returns {outlet_id, already_added}.
create or replace function public.decide_store_request(
  p_id uuid, p_approve boolean, p_note text default null, p_radius integer default 150
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r public.store_requests;
  existing public.outlets;
  oid uuid;
  was boolean := false;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Only an admin can answer a store request';
  end if;
  select * into r from public.store_requests where id = p_id for update;
  if r.id is null then
    raise exception 'That request no longer exists';
  end if;
  if r.status <> 'pending' then
    raise exception 'That request has already been answered';
  end if;

  if not coalesce(p_approve, false) then
    update public.store_requests
       set status = 'rejected', decision_note = left(note, 400), decided_by = auth.uid(), decided_at = now()
     where id = p_id;
    insert into public.audit_log (actor_id, action, target_table, target_id, meta)
    values (auth.uid(), 'store_request.reject', 'store_requests', p_id,
            jsonb_build_object('name', r.name, 'user_id', r.user_id));
    return jsonb_build_object('outlet_id', null, 'already_added', false);
  end if;

  if p_radius is null or p_radius < 25 or p_radius > 2000 then
    raise exception 'Give the store''s area as 25 to 2000 metres';
  end if;

  select * into existing from public.outlets o
   where public.store_name_key(o.name) = public.store_name_key(r.name)
   order by o.is_active desc, o.created_at limit 1;
  if existing.id is not null then
    if not existing.is_active then
      raise exception '"%" is already added but switched off. Turn it on from Outlets, then approve this request', existing.name;
    end if;
    oid := existing.id;
    was := true;
  else
    insert into public.outlets (name, address, lat, lng, geofence_radius_m)
    values (r.name, r.address, r.lat, r.lng, p_radius)
    returning id into oid;
  end if;

  insert into public.staff_outlets (user_id, outlet_id, assigned_by)
  values (r.user_id, oid, auth.uid())
  on conflict (user_id, outlet_id) do nothing;

  update public.store_requests
     set status = 'approved', outlet_id = oid, already_added = was, decision_note = left(note, 400),
         decided_by = auth.uid(), decided_at = now()
   where id = p_id;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'store_request.approve', 'store_requests', p_id,
          jsonb_build_object('name', r.name, 'user_id', r.user_id, 'outlet_id', oid, 'already_added', was));
  return jsonb_build_object('outlet_id', oid, 'already_added', was);
end;
$$;
revoke all on function public.decide_store_request(uuid, boolean, text, integer) from public, anon;
grant execute on function public.decide_store_request(uuid, boolean, text, integer) to authenticated;

-- The office switches the feature on or off.
create or replace function public.set_store_requests_on(p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change this';
  end if;
  if p_on is null then
    raise exception 'Say on or off';
  end if;
  update public.system_settings set store_requests_on = p_on, updated_at = now() where id;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'store_request.switch', 'system_settings', null, jsonb_build_object('on', p_on));
end;
$$;
revoke all on function public.set_store_requests_on(boolean) from public, anon;
grant execute on function public.set_store_requests_on(boolean) to authenticated;

-- A test-run reset clears the requests with the stores.
create or replace function public.reset_category_tables()
returns table (category text, table_name text, step integer)
language sql immutable as $$
  select split_part(v.x, ':', 1), split_part(v.x, ':', 2), v.n::integer
  from unnest(array[
    'teams:staff_outlets', 'xm:xm_reconciliations', 'xm:xm_expiry_alerts', 'xm:xm_count_lines',
    'xm:xm_counts', 'xm:xm_sale_lines', 'xm:xm_sales', 'xm:xm_policy_reads',
    'xm:xm_monthly_grades', 'xm:xm_targets', 'xm:xm_supplies', 'xm:xm_supply_imports',
    'stock_counts:store_count_sheets', 'stock_counts:store_counts',
    'stock_counts:count_request_targets', 'stock_counts:count_requests', 'reports:report_files',
    'reports:report_photos', 'reports:reports', 'visits_places:place_naming_due',
    'visits_places:visit_checkout_reminders', 'visits_places:store_visits', 'clock_ins:follow_sessions',
    'clock_ins:location_off_spells', 'clock_ins:location_alerts',
    'clock_ins:location_pings', 'clock_ins:excuse_checks', 'clock_ins:phone_checks',
    'clock_ins:photo_checks', 'clock_ins:device_beacons', 'clock_ins:clock_out_reminders',
    'clock_ins:tracking_tokens', 'clock_ins:integrity_flags', 'clock_ins:field_corrections',
    'clock_ins:attendance',
    'leave_schedules:leave_requests', 'leave_schedules:schedule_overrides',
    'leave_schedules:work_patterns', 'support:message_reads', 'support:messages',
    'support:message_threads', 'support:support_messages', 'support:support_threads',
    'notifications:app_update_notices', 'notifications:notification_deliveries', 'notifications:scheduled_notifications',
    'notifications:notifications', 'activity:user_activity', 'ask:assistant_conversations',
    'stores:store_requests', 'stores:xm_stores', 'stores:outlets', 'audit:audit_log'
  ]) with ordinality as v(x, n);
$$;

select 'Store requests (0121) installed' as result;
