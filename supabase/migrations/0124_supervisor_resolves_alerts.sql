-- =====================================================================
-- XTEND migration 0124 — A supervisor resolves their own team's alerts
--
-- Alerts (Attendance → Alerts) could only be resolved by an admin, so a
-- supervisor could see their team's alerts and do nothing about them.
-- Now an admin, or the supervisor of the person the alert is about
-- (supervises_user), resolves it, one at a time or several together, each
-- with an audit row (alert.resolve) naming whoever did it. A supervisor
-- never resolves another team's alert; staff never resolve any.
--
-- Rerunnable (it replaces resolve_alert and resolve_alerts).
-- =====================================================================

create or replace function public.resolve_alert(p_alert_id uuid, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  who uuid;
begin
  select a.user_id into who from public.location_alerts a where a.id = p_alert_id;
  -- The same answer whether or not the alert exists, for anyone who may not resolve it.
  if not (public.is_admin() or (who is not null and public.supervises_user(who))) then
    raise exception 'Only an admin or the person''s supervisor can resolve an alert';
  end if;
  if who is null then
    raise exception 'Alert not found';
  end if;

  update public.location_alerts
  set is_resolved = true,
      resolved_by = auth.uid(),
      resolved_at = now(),
      note        = p_note
  where id = p_alert_id;

  -- Supervisors cannot call write_audit, so the row is written here.
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'alert.resolve', 'location_alerts', p_alert_id, jsonb_build_object('note', p_note));
end;
$$;
revoke all on function public.resolve_alert(uuid, text) from public, anon;
grant execute on function public.resolve_alert(uuid, text) to authenticated, service_role;

create or replace function public.resolve_alerts(p_alert_ids uuid[], p_note text)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  done uuid;
  n integer := 0;
begin
  if not (public.is_admin() or public.current_user_role() = 'supervisor'::user_role) then
    raise exception 'Only an admin or the person''s supervisor can resolve an alert';
  end if;
  if coalesce(array_length(p_alert_ids, 1), 0) = 0 then
    return 0;
  end if;
  if array_length(p_alert_ids, 1) > 500 then
    raise exception 'Resolve at most 500 alerts at a time';
  end if;

  -- A supervisor's list can only ever hold their own team's alerts: any
  -- other is refused, and nothing is resolved.
  if not public.is_admin() and exists (
    select 1 from public.location_alerts a
    where a.id = any(p_alert_ids) and not public.supervises_user(a.user_id)
  ) then
    raise exception 'Only an admin or the person''s supervisor can resolve an alert';
  end if;

  for done in
    update public.location_alerts
    set is_resolved = true,
        resolved_by = auth.uid(),
        resolved_at = now(),
        note        = p_note
    where id = any(p_alert_ids) and not is_resolved
    returning id
  loop
    insert into public.audit_log (actor_id, action, target_table, target_id, meta)
    values (auth.uid(), 'alert.resolve', 'location_alerts', done,
            jsonb_build_object('note', p_note, 'together_with', array_length(p_alert_ids, 1)));
    n := n + 1;
  end loop;

  return n;
end;
$$;
revoke all on function public.resolve_alerts(uuid[], text) from public, anon;
grant execute on function public.resolve_alerts(uuid[], text) to authenticated, service_role;

select 'Supervisor resolves alerts (0124) installed' as result;
