-- =====================================================================
-- XTEND migration 0122 — A supervisor approves their own team's stores
--
-- Until now only an admin could answer a suggested store (0121). A
-- supervisor can now approve or decline the requests of the people on their
-- own team: the store is added (or the existing one used) and allocated to
-- the person, exactly as when an admin answers. A supervisor never sees or
-- answers another team's requests (supervises_user). Staff cannot answer.
-- Switching the whole feature on or off stays with admins.
--
-- Rerunnable (it replaces decide_store_request).
-- =====================================================================

-- The answer, by an admin or the sender's own supervisor. Returns {outlet_id, already_added}.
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
  select * into r from public.store_requests where id = p_id for update;
  -- An admin, or the supervisor of the person who sent it. Anyone else is
  -- told the same thing whether or not the request exists.
  if not (public.is_admin() or (r.id is not null and public.supervises_user(r.user_id))) then
    raise exception 'Only an admin or the person''s supervisor can answer a store request';
  end if;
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

select 'Supervisor store approval (0122) installed' as result;
