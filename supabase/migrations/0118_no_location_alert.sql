-- =====================================================================
-- XTEND migration 0118 — "Could not find location" is not "permission off"
--
-- When the phone could not find where it was (Location switched off, no
-- signal, or a phone that cannot give a location at all), the app reported
-- it and log_location_block (0002) filed it under 'permission_denied'. The
-- office then read "Opened Xtend with location off / permission off" for a
-- phone that had allowed Xtend and simply had no signal.
--
--   * new alert type 'no_location': the phone allowed Xtend but could not
--     find a location (reasons 'position_unavailable' and 'unsupported');
--   * 'permission_denied' now only for a real refusal; 'low_accuracy' as
--     before; any other reason is refused;
--   * the same one-row-per-person-per-kind-per-15-minutes rule.
--
-- Rows already recorded are left as they were. Rerunnable.
-- =====================================================================

alter type public.alert_type add value if not exists 'no_location';

create or replace function public.log_location_block(
  p_reason text,
  p_accuracy_m double precision default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
  kind alert_type;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  kind := case p_reason
            when 'low_accuracy' then 'low_accuracy'::alert_type
            when 'permission_denied' then 'permission_denied'::alert_type
            when 'position_unavailable' then 'no_location'::alert_type
            when 'unsupported' then 'no_location'::alert_type
          end;
  if kind is null then
    raise exception 'Unknown location problem: %', p_reason;
  end if;

  -- One row per user per kind per 15 minutes. A retry loop must not
  -- flood the admin queue.
  select id into new_id
  from public.location_alerts
  where user_id = auth.uid()
    and alert_type = kind
    and created_at > now() - interval '15 minutes'
  limit 1;

  if new_id is not null then
    return new_id;
  end if;

  insert into public.location_alerts (user_id, alert_type, distance_m)
  values (auth.uid(), kind, p_accuracy_m)
  returning id into new_id;

  return new_id;
end;
$$;
revoke all on function public.log_location_block(text, double precision) from public, anon;
grant execute on function public.log_location_block(text, double precision) to authenticated, service_role;

select '"Could not find location" alerts (0118) installed' as result;
