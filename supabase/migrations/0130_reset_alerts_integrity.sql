-- ---------------------------------------------------------------------
-- XTEND 0130: Alerts and Integrity can be reset on their own.
-- Until now they were only cleared inside "Clock-ins and locations".
--   * alerts:    location_alerts, location_off_spells
--   * integrity: integrity_flags, phone_checks, photo_checks, device_beacons
-- Clearing clock-ins (or staff accounts) still clears both, because they
-- hang off the clock-ins. Nothing else about a reset changes.
-- ---------------------------------------------------------------------
create or replace function public.reset_category_keys()
returns text[] language sql immutable as $$
  select array['clock_ins', 'alerts', 'integrity', 'visits_places', 'reports', 'stock_counts', 'xm', 'leave_schedules',
               'support', 'notifications', 'activity', 'ask', 'teams', 'stores', 'staff', 'audit'];
$$;

create or replace function public.reset_category_tables()
returns table (category text, table_name text, step integer)
language sql immutable as $$
  select split_part(v.x, ':', 1), split_part(v.x, ':', 2), v.n::integer
  from unnest(array[
    'teams:supervisor_team_rules', 'teams:staff_outlets', 'xm:xm_reconciliations', 'xm:xm_expiry_alerts', 'xm:xm_count_lines',
    'xm:xm_counts', 'xm:xm_sale_lines', 'xm:xm_sales', 'xm:xm_policy_reads',
    'xm:xm_monthly_grades', 'xm:xm_targets', 'xm:xm_supplies', 'xm:xm_supply_imports',
    'stock_counts:store_count_sheets', 'stock_counts:store_counts',
    'stock_counts:count_request_targets', 'stock_counts:count_requests', 'reports:report_files',
    'reports:report_photos', 'reports:reports', 'visits_places:place_naming_due',
    'visits_places:visit_checkout_reminders', 'visits_places:store_visits', 'clock_ins:follow_sessions',
    'alerts:location_off_spells', 'alerts:location_alerts',
    'clock_ins:location_pings', 'clock_ins:excuse_checks', 'integrity:phone_checks',
    'integrity:photo_checks', 'integrity:device_beacons', 'clock_ins:clock_out_reminders',
    'clock_ins:tracking_tokens', 'integrity:integrity_flags', 'clock_ins:field_corrections',
    'clock_ins:attendance',
    'leave_schedules:leave_requests', 'leave_schedules:schedule_overrides',
    'leave_schedules:work_patterns', 'support:message_reads', 'support:messages',
    'support:message_threads', 'support:support_messages', 'support:support_threads',
    'notifications:app_update_notices', 'notifications:notification_deliveries', 'notifications:scheduled_notifications',
    'notifications:notifications', 'activity:user_activity', 'ask:assistant_conversations',
    'stores:store_requests', 'stores:xm_stores', 'stores:outlets', 'audit:audit_log'
  ]) with ordinality as v(x, n);
$$;

create or replace function public.reset_resolve_categories(p_categories text[])
returns text[] language plpgsql immutable as $$
declare
  keys text[] := public.reset_category_keys();
  picked text[] := '{}';
  k text;
begin
  if p_categories is null or cardinality(p_categories) = 0 then
    raise exception 'Choose at least one thing to reset';
  end if;
  foreach k in array p_categories loop
    if k = 'everything' then
      picked := keys;
    elsif k = any(keys) then
      picked := picked || k;
    else
      raise exception 'Unknown thing to reset: %', left(k, 40);
    end if;
  end loop;
  if 'staff' = any(picked) then
    picked := picked || array['clock_ins', 'visits_places', 'reports', 'stock_counts', 'xm'];
  end if;
  if 'stores' = any(picked) then
    picked := picked || array['visits_places', 'stock_counts', 'xm', 'teams'];
  end if;
  if 'clock_ins' = any(picked) then
    picked := picked || array['alerts', 'integrity'];
  end if;
  return array(select x from unnest(keys) with ordinality u(x, n) where x = any(picked) order by n);
end;
$$;

select 'Alerts and integrity reset (0130) installed' as result;
