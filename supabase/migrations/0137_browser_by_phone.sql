-- 0137: which phones may use the browser although their owner is app-only.
--
-- 0084 lets an admin make a merchandiser or marketer "app only": a browser
-- is sent to the download page. The iPhone app is not on the App Store yet,
-- so the office may want iPhones (or Android phones) to keep the browser
-- while the rest use the app. Two switches, both off by default (0084 as it was):
--   * system_settings.browser_ok_ios     an app-only person on an iPhone or iPad
--                                        may use the browser;
--   * system_settings.browser_ok_android the same on an Android phone.
-- A computer is never let through. The server reads the switches with
-- app_only_browser_ok() (src/lib/app-only.ts); admins change them with
-- set_app_only_browser(platform, on), audited.

alter table public.system_settings add column if not exists browser_ok_ios boolean not null default false;
alter table public.system_settings add column if not exists browser_ok_android boolean not null default false;
comment on column public.system_settings.browser_ok_ios is
  'On: app-only staff on an iPhone or iPad may use Xtend in the browser (0137).';
comment on column public.system_settings.browser_ok_android is
  'On: app-only staff on an Android phone may use Xtend in the browser (0137).';

create or replace function public.app_only_browser_ok()
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ios', coalesce((select s.browser_ok_ios from public.system_settings s where s.id), false),
    'android', coalesce((select s.browser_ok_android from public.system_settings s where s.id), false)
  )
$$;
revoke all on function public.app_only_browser_ok() from public, anon;
grant execute on function public.app_only_browser_ok() to authenticated, service_role;

create or replace function public.set_app_only_browser(p_platform text, p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change this';
  end if;
  if p_on is null then
    raise exception 'Say on or off';
  end if;
  if p_platform = 'ios' then
    update public.system_settings set browser_ok_ios = p_on, updated_at = now() where id;
  elsif p_platform = 'android' then
    update public.system_settings set browser_ok_android = p_on, updated_at = now() where id;
  else
    raise exception 'Choose iPhone or Android';
  end if;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'app_only.browser_switch', 'system_settings', null,
          jsonb_build_object('platform', p_platform, 'on', p_on));
end;
$$;
revoke all on function public.set_app_only_browser(text, boolean) from public, anon;
grant execute on function public.set_app_only_browser(text, boolean) to authenticated;

select 'Browser by phone type (0137) installed' as result;
