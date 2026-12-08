-- =====================================================================
-- XTEND migration 0123 — New people join a supervisor's team by themselves
--
-- "Everyone at once" (Teams) moves the people who are there today. A
-- standing rule keeps it true for whoever joins later:
--
--   * supervisor_team_rules: "all marketers", "all merchandisers" or
--     "everyone", in all stores or at one store, go to this supervisor.
--     Admins read and change them (set_team_rule, remove_team_rule, both
--     audited);
--   * a trigger on profiles: when a field person (merchandiser or marketer)
--     is created with nobody to report to, or later gets their role or home
--     store set while they have nobody, the matching rule puts them on the
--     supervisor's team. Somebody who already has a supervisor is never
--     moved by a rule; a supervisor adding their own staff keeps them. When
--     several rules match, a store rule beats a role-only rule, a marketers
--     or merchandisers rule beats "everyone", then the oldest rule. A rule
--     whose supervisor is deactivated, or no longer a supervisor or admin,
--     does nothing.
--
-- The test-run reset (0066) clears the rules with the teams.
-- Rerunnable.
-- =====================================================================

create table if not exists public.supervisor_team_rules (
  id            uuid primary key default gen_random_uuid(),
  supervisor_id uuid not null references public.profiles(id) on delete cascade,
  role          text not null check (role in ('all', 'merchandiser', 'marketer')),
  outlet_id     uuid references public.outlets(id) on delete cascade,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now()
);
create unique index if not exists supervisor_team_rules_unique
  on public.supervisor_team_rules (supervisor_id, role, coalesce(outlet_id, '00000000-0000-0000-0000-000000000000'::uuid));
alter table public.supervisor_team_rules enable row level security;
revoke all on public.supervisor_team_rules from anon, authenticated;
grant select on public.supervisor_team_rules to authenticated;
drop policy if exists supervisor_team_rules_admin_read on public.supervisor_team_rules;
create policy supervisor_team_rules_admin_read on public.supervisor_team_rules
  for select to authenticated using (public.is_admin());

-- The supervisor a new field person should report to (null: no rule).
create or replace function public.team_rule_supervisor(p_role user_role, p_outlet uuid)
returns uuid
language sql stable security definer set search_path = public as $$
  select r.supervisor_id
  from public.supervisor_team_rules r
  join public.profiles s on s.id = r.supervisor_id
  where s.is_active
    and s.role in ('supervisor'::user_role, 'admin'::user_role)
    and (r.role = 'all' or r.role = p_role::text)
    and (r.outlet_id is null or r.outlet_id = p_outlet)
  order by (r.outlet_id is not null) desc, (r.role <> 'all') desc, r.created_at, r.id
  limit 1;
$$;
revoke all on function public.team_rule_supervisor(user_role, uuid) from public, anon, authenticated;

create or replace function public.profiles_team_rule()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.supervisor_id is null
     and new.is_active
     and public.is_field_role(new.role)
     and (tg_op = 'INSERT'
          or (old.supervisor_id is null
              and (new.role is distinct from old.role or new.outlet_id is distinct from old.outlet_id))) then
    new.supervisor_id := public.team_rule_supervisor(new.role, new.outlet_id);
  end if;
  return new;
end;
$$;
revoke all on function public.profiles_team_rule() from public, anon, authenticated;
drop trigger if exists trg_profiles_zz_team_rule on public.profiles;
create trigger trg_profiles_zz_team_rule
  before insert or update on public.profiles
  for each row execute function public.profiles_team_rule();

-- Admins add a rule (the same rule twice is one rule). Returns its id.
create or replace function public.set_team_rule(p_supervisor uuid, p_role text, p_outlet uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change this';
  end if;
  if p_role is null or p_role not in ('all', 'merchandiser', 'marketer') then
    raise exception 'Pick marketers, merchandisers or everyone';
  end if;
  if not exists (select 1 from public.profiles s
                 where s.id = p_supervisor and s.is_active and s.role in ('supervisor'::user_role, 'admin'::user_role)) then
    raise exception 'That person is not a supervisor';
  end if;
  if p_outlet is not null and not exists (select 1 from public.outlets o where o.id = p_outlet) then
    raise exception 'That store does not exist';
  end if;
  insert into public.supervisor_team_rules (supervisor_id, role, outlet_id, created_by)
  values (p_supervisor, p_role, p_outlet, auth.uid())
  on conflict do nothing
  returning id into rid;
  if rid is null then
    select r.id into rid from public.supervisor_team_rules r
     where r.supervisor_id = p_supervisor and r.role = p_role
       and r.outlet_id is not distinct from p_outlet;
  else
    insert into public.audit_log (actor_id, action, target_table, target_id, meta)
    values (auth.uid(), 'team_rule.add', 'supervisor_team_rules', rid,
            jsonb_build_object('supervisor_id', p_supervisor, 'role', p_role, 'outlet_id', p_outlet));
  end if;
  return rid;
end;
$$;
revoke all on function public.set_team_rule(uuid, text, uuid) from public, anon;
grant execute on function public.set_team_rule(uuid, text, uuid) to authenticated;

create or replace function public.remove_team_rule(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  r public.supervisor_team_rules;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change this';
  end if;
  delete from public.supervisor_team_rules where id = p_id returning * into r;
  if r.id is not null then
    insert into public.audit_log (actor_id, action, target_table, target_id, meta)
    values (auth.uid(), 'team_rule.remove', 'supervisor_team_rules', p_id,
            jsonb_build_object('supervisor_id', r.supervisor_id, 'role', r.role, 'outlet_id', r.outlet_id));
  end if;
end;
$$;
revoke all on function public.remove_team_rule(uuid) from public, anon;
grant execute on function public.remove_team_rule(uuid) to authenticated;

-- A test-run reset clears the rules with the teams.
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

select 'Team rules (0123) installed' as result;
