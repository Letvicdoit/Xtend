-- =====================================================================
-- XTEND migration 0127 — Edit, take back or delete a store request
--
-- On Store requests an admin, or the sender's own supervisor, can now:
--
--   * edit a waiting request before answering it: the name, the address and
--     where it is (edit_store_request). Google's check was about what the
--     person sent, so an edited request is marked "unchecked";
--   * revoke an answer (revoke_store_request): an approved request has the
--     allocation to the person taken away, and the store it added is removed
--     when nobody else uses it (no other staff placed there, no history),
--     else left as it is; the request goes back to waiting so it can be
--     edited and answered again. A declined request goes back to waiting too;
--   * delete a request (delete_store_request): only the record goes; a store
--     it added stays.
--
-- Each is audited. Rerunnable.
-- =====================================================================

create or replace function public.edit_store_request(
  p_id uuid, p_name text, p_address text, p_lat double precision, p_lng double precision
) returns void
language plpgsql security definer set search_path = public as $$
declare
  r public.store_requests;
  nm text := btrim(coalesce(p_name, ''));
  ad text := btrim(coalesce(p_address, ''));
  moved boolean;
begin
  select * into r from public.store_requests where id = p_id for update;
  if not (public.is_admin() or (r.id is not null and public.supervises_user(r.user_id))) then
    raise exception 'Only an admin or the person''s supervisor can change a store request';
  end if;
  if r.id is null then
    raise exception 'That request no longer exists';
  end if;
  if r.status <> 'pending' then
    raise exception 'Only a request that is still waiting can be edited. Take back the answer first';
  end if;
  if length(nm) < 2 or length(nm) > 160 then
    raise exception 'Type the store''s name';
  end if;
  if length(ad) < 3 or length(ad) > 400 then
    raise exception 'Type the store''s address';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'The store needs a position on the map';
  end if;
  if not (public.text_is_clean(nm) and public.text_is_clean(ad)) then
    raise exception 'The name or address has characters that are not allowed';
  end if;
  moved := nm is distinct from r.name or ad is distinct from r.address
           or p_lat is distinct from r.lat or p_lng is distinct from r.lng;
  update public.store_requests
     set name = nm, address = ad, lat = p_lat, lng = p_lng,
         google_status = case when moved then 'unchecked' else google_status end
   where id = p_id;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'store_request.edit', 'store_requests', p_id,
          jsonb_build_object('from', jsonb_build_object('name', r.name, 'address', r.address, 'lat', r.lat, 'lng', r.lng),
                             'to', jsonb_build_object('name', nm, 'address', ad, 'lat', p_lat, 'lng', p_lng)));
end;
$$;
revoke all on function public.edit_store_request(uuid, text, text, double precision, double precision) from public, anon;
grant execute on function public.edit_store_request(uuid, text, text, double precision, double precision) to authenticated;

-- Returns {store_removed, store_kept}: whether the store the request added was removed.
create or replace function public.revoke_store_request(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r public.store_requests;
  removed boolean := false;
  kept boolean := false;
  others integer;
begin
  select * into r from public.store_requests where id = p_id for update;
  if not (public.is_admin() or (r.id is not null and public.supervises_user(r.user_id))) then
    raise exception 'Only an admin or the person''s supervisor can change a store request';
  end if;
  if r.id is null then
    raise exception 'That request no longer exists';
  end if;
  if r.status = 'pending' then
    raise exception 'That request is already waiting for an answer';
  end if;

  if r.status = 'approved' and r.outlet_id is not null then
    delete from public.staff_outlets where user_id = r.user_id and outlet_id = r.outlet_id;
    if not r.already_added then
      -- The store this request added: removed only when nobody else uses it and it has no history.
      select (select count(*) from public.staff_outlets s where s.outlet_id = r.outlet_id)
           + (select count(*) from public.profiles p where p.outlet_id = r.outlet_id)
        into others;
      if others = 0 then
        begin
          delete from public.outlets where id = r.outlet_id;
          removed := true;
        exception when foreign_key_violation then
          kept := true;
        end;
      else
        kept := true;
      end if;
    end if;
  end if;

  update public.store_requests
     set status = 'pending', outlet_id = null, already_added = false,
         decision_note = null, decided_by = null, decided_at = null
   where id = p_id;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'store_request.revoke', 'store_requests', p_id,
          jsonb_build_object('name', r.name, 'user_id', r.user_id, 'was', r.status,
                             'store_removed', removed, 'store_kept', kept));
  return jsonb_build_object('store_removed', removed, 'store_kept', kept);
end;
$$;
revoke all on function public.revoke_store_request(uuid) from public, anon;
grant execute on function public.revoke_store_request(uuid) to authenticated;

-- Only the record goes: a store the request added, and its allocations, stay.
create or replace function public.delete_store_request(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  r public.store_requests;
begin
  select * into r from public.store_requests where id = p_id for update;
  if not (public.is_admin() or (r.id is not null and public.supervises_user(r.user_id))) then
    raise exception 'Only an admin or the person''s supervisor can change a store request';
  end if;
  if r.id is null then
    raise exception 'That request no longer exists';
  end if;
  delete from public.store_requests where id = p_id;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'store_request.delete', 'store_requests', p_id,
          jsonb_build_object('name', r.name, 'user_id', r.user_id, 'status', r.status));
end;
$$;
revoke all on function public.delete_store_request(uuid) from public, anon;
grant execute on function public.delete_store_request(uuid) to authenticated;

select 'Store request manage (0127) installed' as result;
