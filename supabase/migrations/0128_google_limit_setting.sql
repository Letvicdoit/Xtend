-- =====================================================================
-- XTEND migration 0128 — The Google lookup limit is set on the dashboard
--
-- Xtend caps the paid Google Maps requests it sends each month so a bill
-- cannot run away. The cap was only the server's GOOGLE_MONTHLY_LOOKUP_LIMIT
-- setting (20,000 when unset). Admins now set it on Places:
--
--   * system_settings.google_monthly_limit: empty (null) = use the server's
--     setting as before; 0 = no limit; a number = that many a month;
--   * set_google_monthly_limit(limit): admins only, audited. Pass null to go
--     back to the server's setting.
--
-- Once the limit is reached Xtend uses OpenStreetMap until next month.
-- Rerunnable.
-- =====================================================================

alter table public.system_settings add column if not exists google_monthly_limit integer;
alter table public.system_settings drop constraint if exists system_settings_google_monthly_limit_check;
alter table public.system_settings add constraint system_settings_google_monthly_limit_check
  check (google_monthly_limit is null or google_monthly_limit between 0 and 10000000);
comment on column public.system_settings.google_monthly_limit is
  'Most paid Google Maps requests a month (Lagos time). null: the server''s GOOGLE_MONTHLY_LOOKUP_LIMIT (20,000 when unset); 0: no limit (0128).';

create or replace function public.set_google_monthly_limit(p_limit integer)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change this';
  end if;
  if p_limit is not null and (p_limit < 0 or p_limit > 10000000) then
    raise exception 'Give the limit as a number from 0 to 10,000,000 (0 for no limit)';
  end if;
  update public.system_settings set google_monthly_limit = p_limit, updated_at = now() where id;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'google_limit.set', 'system_settings', null, jsonb_build_object('limit', p_limit));
end;
$$;
revoke all on function public.set_google_monthly_limit(integer) from public, anon;
grant execute on function public.set_google_monthly_limit(integer) to authenticated;

select 'Google lookup limit setting (0128) installed' as result;
