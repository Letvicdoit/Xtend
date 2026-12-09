-- =====================================================================
-- XTEND migration 0125 — The leave alarm has an on/off switch
--
-- When someone moves away from their place without checking out, the phone
-- rings and vibrates: "Check out before you leave" at a store they are
-- checked in at (2026-11-26), and now also "Clock out before you go" once
-- they may clock out and step away from their store. Admins can switch the
-- whole alarm off and on:
--
--   * system_settings.leave_alarm_on (default on);
--   * leave_alarm_enabled(): anyone signed in can ask (the phone's server
--     route reads it);
--   * set_leave_alarm_on(on): admins only, audited.
--
-- Off: the phones are told there is nothing to watch, so the alarm stops
-- and nobody is rung. The 20-minute "Still at the store?" reminders and the
-- clock-out reminders are separate and carry on.
-- Rerunnable.
-- =====================================================================

alter table public.system_settings add column if not exists leave_alarm_on boolean not null default true;
comment on column public.system_settings.leave_alarm_on is
  'On: the phone rings and vibrates when someone leaves a store without checking out, or steps away from their store after clock-out time without clocking out (0125).';

create or replace function public.leave_alarm_enabled()
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select s.leave_alarm_on from public.system_settings s where s.id), true)
$$;
revoke all on function public.leave_alarm_enabled() from public, anon;
grant execute on function public.leave_alarm_enabled() to authenticated, service_role;

create or replace function public.set_leave_alarm_on(p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change this';
  end if;
  if p_on is null then
    raise exception 'Say on or off';
  end if;
  update public.system_settings set leave_alarm_on = p_on, updated_at = now() where id;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'leave_alarm.switch', 'system_settings', null, jsonb_build_object('on', p_on));
end;
$$;
revoke all on function public.set_leave_alarm_on(boolean) from public, anon;
grant execute on function public.set_leave_alarm_on(boolean) to authenticated;

select 'Leave alarm switch (0125) installed' as result;
