-- =====================================================================
-- XTEND 0134: a daily nudge about missing store counts.
--   * count_chase_rows(month): the flagging rule of 0133 with no sign-in
--     needed (server only); count_chase() now reads from it;
--   * count_chase_notice_due(): who should be told today and about whom:
--     each admin hears about every flagged merchandiser, each supervisor
--     about their own team (same team rule as supervises_user);
--   * claim_count_chase_notice(): true once per Lagos day, so the job can
--     run more than once without telling anyone twice.
-- Rerunnable.
-- =====================================================================
create or replace function public.count_chase_rows(p_month date default null)
returns table (user_id uuid, full_name text, counted boolean, last_count_on date, asked_due date, flagged boolean, why text)
language sql stable security definer set search_path = public as $$
  with p as (
    select date_trunc('month', coalesce(p_month, public.business_date()))::date as m_start,
           (date_trunc('month', coalesce(p_month, public.business_date())) + interval '1 month')::date as m_end,
           public.is_month_end_window() as window_open
  ), team as (
    select pr.id, pr.full_name
      from public.profiles pr
     where pr.is_active and pr.role = 'merchandiser'::user_role and public.person_counts_stock(pr.id)
  ), done as (
    select u.id as uid, max(u.d) as last_on
      from (
        select c.user_id as id, c.count_date as d from public.store_counts c, p
         where c.count_date >= p.m_start and c.count_date < p.m_end
        union all
        select s.user_id, s.count_date from public.store_count_sheets s, p
         where s.count_date >= p.m_start and s.count_date < p.m_end
      ) u
     group by u.id
  ), asked as (
    select t.user_id as uid, min(r.due_date) as due
      from public.count_request_targets t
      join public.count_requests r on r.id = t.request_id
     where r.closed_at is null
       and not exists (select 1 from public.store_counts c where c.request_id = r.id and c.user_id = t.user_id)
       and not exists (select 1 from public.store_count_sheets s where s.request_id = r.id and s.user_id = t.user_id)
     group by t.user_id
  )
  select tm.id, tm.full_name, d.last_on is not null, d.last_on, a.due,
         (d.last_on is null and (p.window_open or a.due < public.business_date())),
         case
           when d.last_on is not null then null
           when a.due is not null and a.due < public.business_date() then 'Asked for a count due ' || to_char(a.due, 'DD Mon') || ' and has not sent one'
           when p.window_open then 'No count sent this month (month-end counting is open)'
           else null
         end
    from team tm cross join p
    left join done d on d.uid = tm.id
    left join asked a on a.uid = tm.id
   order by 6 desc, tm.full_name
$$;
revoke all on function public.count_chase_rows(date) from public, anon, authenticated;
grant execute on function public.count_chase_rows(date) to service_role;

-- The screen's version: the same rows, narrowed to who the caller may see.
create or replace function public.count_chase(p_month date default null)
returns table (user_id uuid, full_name text, counted boolean, last_count_on date, asked_due date, flagged boolean, why text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_admin() or exists (
        select 1 from public.profiles me
         where me.id = auth.uid() and me.is_active and me.role = 'supervisor'::user_role)) then
    return;
  end if;
  return query
  select r.* from public.count_chase_rows(p_month) r
   where public.is_admin() or public.supervises_user(r.user_id);
end;
$$;
revoke all on function public.count_chase(date) from public, anon;
grant execute on function public.count_chase(date) to authenticated, service_role;

create or replace function public.count_chase_notice_due()
returns table (recipient_id uuid, flagged_count integer, names text[])
language sql stable security definer set search_path = public as $$
  with flagged as (select * from public.count_chase_rows() where flagged),
  pairs as (
    select a.id as rid, f.user_id, f.full_name
      from public.profiles a cross join flagged f
     where a.is_active and a.role = 'admin'::user_role
    union
    select me.id, f.user_id, f.full_name
      from public.profiles me
      join flagged f on true
      join public.profiles them on them.id = f.user_id
     where me.is_active and me.role = 'supervisor'::user_role
       and (
         them.supervisor_id = me.id
         or (me.outlet_id is not null and them.outlet_id = me.outlet_id)
         or (me.outlet_id is not null
             and exists (select 1 from public.staff_outlets s where s.user_id = them.id and s.outlet_id = me.outlet_id))
       )
  )
  select rid, count(*)::integer, array_agg(full_name order by full_name) from pairs group by rid
$$;
revoke all on function public.count_chase_notice_due() from public, anon, authenticated;
grant execute on function public.count_chase_notice_due() to service_role;

create or replace function public.claim_count_chase_notice()
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  cur jsonb;
begin
  insert into public.job_runs (job, last_run_at, last_result)
  values ('count_chase_notice', '-infinity', '{}'::jsonb)
  on conflict (job) do nothing;
  select last_result into cur from public.job_runs where job = 'count_chase_notice' for update;
  if cur->>'day' = public.business_date()::text then
    return false;
  end if;
  update public.job_runs
     set last_run_at = now(), last_result = jsonb_build_object('day', public.business_date()::text)
   where job = 'count_chase_notice';
  return true;
end;
$$;
revoke all on function public.claim_count_chase_notice() from public, anon, authenticated;
grant execute on function public.claim_count_chase_notice() to service_role;

select 'Count chase notices (0134) installed' as result;
