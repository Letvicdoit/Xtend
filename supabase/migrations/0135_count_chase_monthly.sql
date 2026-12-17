-- =====================================================================
-- XTEND 0135: store counts are monthly, so the reminder is not daily.
-- The office is told (only about people still not counted):
--   * once on the day month-end counting opens,
--   * once on the last day of the month,
--   * once the day after a count that was asked for passes its date.
-- count_chase_stage() names today's moment (or nothing), and
-- claim_count_chase_notice(key) is true once for each moment, ever, so
-- the job can run as often as it likes. Replaces the once-a-day claim of 0134.
-- Rerunnable.
-- =====================================================================
create or replace function public.count_chase_stage()
returns text
language plpgsql stable security definer set search_path = public as $$
declare
  today date := public.business_date();
  last_day date := (date_trunc('month', today) + interval '1 month')::date - 1;
  late date;
begin
  if public.is_month_end_window(today) then
    return case when today = last_day then to_char(today, 'YYYY-MM') || '-last'
                else to_char(today, 'YYYY-MM') || '-open' end;
  end if;
  select max(asked_due) into late from public.count_chase_rows() where flagged and asked_due is not null and asked_due < today;
  if late is not null then
    return 'ask-' || late::text;
  end if;
  return null;
end;
$$;
revoke all on function public.count_chase_stage() from public, anon, authenticated;
grant execute on function public.count_chase_stage() to service_role;

drop function if exists public.claim_count_chase_notice();
create or replace function public.claim_count_chase_notice(p_key text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  cur jsonb;
begin
  insert into public.job_runs (job, last_run_at, last_result)
  values ('count_chase_notice', '-infinity', '{}'::jsonb)
  on conflict (job) do nothing;
  select last_result into cur from public.job_runs where job = 'count_chase_notice' for update;
  if coalesce(cur->'keys', '[]'::jsonb) ? p_key then
    return false;
  end if;
  update public.job_runs
     set last_run_at = now(),
         last_result = jsonb_build_object('keys',
           (select coalesce(jsonb_agg(k), '[]'::jsonb) from (
              select k from jsonb_array_elements_text(coalesce(cur->'keys', '[]'::jsonb)) k
               order by k desc limit 23) x) || to_jsonb(p_key))
   where job = 'count_chase_notice';
  return true;
end;
$$;
revoke all on function public.claim_count_chase_notice(text) from public, anon, authenticated;
grant execute on function public.claim_count_chase_notice(text) to service_role;

select 'Monthly count reminders (0135) installed' as result;
