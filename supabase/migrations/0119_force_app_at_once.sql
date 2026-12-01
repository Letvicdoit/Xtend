-- =====================================================================
-- XTEND migration 0119 — The new phone app must be installed at once
--
-- 0113 stopped an old phone app only after three "Please update Xtend"
-- reminders (about six days) and a grace time. The owner wants the new app
-- installed as soon as it is released. Now:
--
--   * system_settings.force_app_at_once (default on): every phone app older
--     than the newest published build shows only "Install the new Xtend
--     app" until it is installed (once signed in). Off: the 0113
--     reminders-then-stop rule as before;
--   * app_force_at_once(): the switch, for anyone signed in (nothing
--     privileged is open to signed-out callers, 0078);
--   * set_force_app_at_once(on): admins only (the route audits it).
--
-- Rerunnable.
-- =====================================================================

alter table public.system_settings add column if not exists force_app_at_once boolean not null default true;
comment on column public.system_settings.force_app_at_once is
  'On: a phone app older than the newest published build must be replaced at once (0119).';

create or replace function public.app_force_at_once()
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select s.force_app_at_once from public.system_settings s where s.id), true);
$$;
revoke all on function public.app_force_at_once() from public, anon;
grant execute on function public.app_force_at_once() to authenticated, service_role;

create or replace function public.set_force_app_at_once(p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change this';
  end if;
  if p_on is null then
    raise exception 'Say on or off';
  end if;
  update public.system_settings set force_app_at_once = p_on, updated_at = now() where id;
end;
$$;
revoke all on function public.set_force_app_at_once(boolean) from public, anon;
grant execute on function public.set_force_app_at_once(boolean) to authenticated, service_role;

select 'New phone app required at once (0119) installed' as result;
