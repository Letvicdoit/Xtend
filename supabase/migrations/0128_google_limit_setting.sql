-- =====================================================================
-- XTEND migration 0128 — The office sets the Google monthly limit
--
-- Google place requests are paid, so they stop at a monthly limit
-- (GOOGLE_MONTHLY_LOOKUP_LIMIT, 20,000 when not set). Changing it needed a
-- new setting on the server. Now an admin sets it on the Places page:
--
--   * system_settings.google_monthly_limit: null = use the server's
--     setting (or 20,000); 0 = no limit; a number above zero = that limit;
--   * google_monthly_limit_setting(): what the server reads on each lookup
--     (the signed-in app and the server can ask);
--   * set_google_monthly_limit(limit): admins only, audited. Null goes back
--     to the server's setting.
--
-- Once this month's Google requests reach the limit, OpenStreetMap is used
-- until the next month (unchanged).
-- Rerunnable.
-- =====================================================================

alter table public.system_settings add column if not exists google_monthly_limit integer;
alter table public.system_settings drop constraint if exists system_settings_google_monthly_limit_check;
alter table public.system_settings add constraint system_settings_google_monthly_limit_check
  check (google_monthly_limit is null or google_monthly_limit >= 0);
comment on column public.system_settings.google_monthly_limit is
  'Most Google place requests a month, set by an admin (0128). Null: the server setting or 20,000. 0: no limit.';

create or replace function public.google_monthly_limit_setting()
returns integer
language sql stable security definer set search_path = public as $$
  select (select s.google_monthly_limit from public.system_settings s where s.id)
$$;
revoke all on function public.google_monthly_limit_setting() from public, anon;
grant execute on function public.google_monthly_limit_setting() to authenticated, service_role;

create or replace function public.set_google_monthly_limit(p_limit integer)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change this';
  end if;
  if p_limit is not null and (p_limit < 0 or p_limit > 100000000) then
    raise exception 'Use a whole number from 0 (no limit) upwards';
  end if;
  update public.system_settings set google_monthly_limit = p_limit, updated_at = now() where id;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'google_limit.set', 'system_settings', null, jsonb_build_object('limit', p_limit));
end;
$$;
revoke all on function public.set_google_monthly_limit(integer) from public, anon;
grant execute on function public.set_google_monthly_limit(integer) to authenticated;

select 'Google monthly limit setting (0128) installed' as result;
