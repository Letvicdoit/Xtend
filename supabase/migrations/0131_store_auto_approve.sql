-- =====================================================================
-- XTEND 0131: the admin can let suggested stores approve themselves.
--   system_settings.store_requests_auto: 'off' (default: the office answers
--   each one), 'google' (a request Google Maps confirmed is approved at
--   once; anything else waits for the office) or 'all' (every request).
--   * store_requests_auto_mode(): anyone signed in / the server reads it;
--   * set_store_requests_auto(mode): admins only, audited;
--   * auto_approve_store_request(id): the server only (service role), called
--     right after a request is saved. It does exactly what an approval does
--     (adds the store or uses the existing one, allocates it to the sender)
--     but only when the setting allows it. Never throws: a request that
--     cannot be approved by itself simply stays waiting for the office.
-- Rerunnable.
-- =====================================================================
alter table public.system_settings add column if not exists store_requests_auto text not null default 'off';
alter table public.system_settings drop constraint if exists system_settings_store_requests_auto_check;
alter table public.system_settings add constraint system_settings_store_requests_auto_check
  check (store_requests_auto in ('off', 'google', 'all'));

create or replace function public.store_requests_auto_mode()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select s.store_requests_auto from public.system_settings s where s.id), 'off')
$$;
revoke all on function public.store_requests_auto_mode() from public, anon;
grant execute on function public.store_requests_auto_mode() to authenticated, service_role;

create or replace function public.set_store_requests_auto(p_mode text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change this';
  end if;
  if p_mode is null or p_mode not in ('off', 'google', 'all') then
    raise exception 'Choose off, only Google-confirmed stores, or all stores';
  end if;
  update public.system_settings set store_requests_auto = p_mode, updated_at = now() where id;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'store_request.auto_switch', 'system_settings', null, jsonb_build_object('mode', p_mode));
end;
$$;
revoke all on function public.set_store_requests_auto(text) from public, anon;
grant execute on function public.set_store_requests_auto(text) to authenticated;

create or replace function public.auto_approve_store_request(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  mode text := public.store_requests_auto_mode();
  r public.store_requests;
  existing public.outlets;
  oid uuid;
  was boolean := false;
begin
  if mode = 'off' then
    return jsonb_build_object('approved', false);
  end if;
  select * into r from public.store_requests where id = p_id for update;
  if r.id is null or r.status <> 'pending' then
    return jsonb_build_object('approved', false);
  end if;
  if mode = 'google' and r.google_status <> 'confirmed' then
    return jsonb_build_object('approved', false);
  end if;

  select * into existing from public.outlets o
   where public.store_name_key(o.name) = public.store_name_key(r.name)
   order by o.is_active desc, o.created_at limit 1;
  if existing.id is not null then
    -- Switched off on purpose: the office decides, not the system.
    if not existing.is_active then
      return jsonb_build_object('approved', false);
    end if;
    oid := existing.id;
    was := true;
  else
    insert into public.outlets (name, address, lat, lng, geofence_radius_m)
    values (r.name, r.address, r.lat, r.lng, 150)
    returning id into oid;
  end if;

  insert into public.staff_outlets (user_id, outlet_id, assigned_by)
  values (r.user_id, oid, null)
  on conflict (user_id, outlet_id) do nothing;

  update public.store_requests
     set status = 'approved', outlet_id = oid, already_added = was,
         decision_note = 'Approved automatically', decided_by = null, decided_at = now()
   where id = p_id;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (null, 'store_request.auto_approve', 'store_requests', p_id,
          jsonb_build_object('name', r.name, 'user_id', r.user_id, 'outlet_id', oid, 'already_added', was, 'mode', mode));
  return jsonb_build_object('approved', true, 'outlet_id', oid, 'already_added', was, 'name', r.name, 'user_id', r.user_id);
end;
$$;
revoke all on function public.auto_approve_store_request(uuid) from public, anon, authenticated;
grant execute on function public.auto_approve_store_request(uuid) to service_role;

select 'Store auto approval (0131) installed' as result;
