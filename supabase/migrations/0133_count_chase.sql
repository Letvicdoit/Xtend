-- =====================================================================
-- XTEND 0133: who still owes a store count.
-- count_chase(p_month) lists, for the office, each merchandiser who takes
-- stock counts and whether they have sent one this month (a typed count or
-- a count sheet). A person is FLAGGED when they have sent nothing this
-- month and either the month-end counting window is open, or a count that
-- was asked of them is past its due date without an answer.
-- An admin sees everyone; a supervisor only their own team. Rerunnable.
-- =====================================================================
create or replace function public.count_chase(p_month date default null)
returns table (
  user_id        uuid,
  full_name      text,
  counted        boolean,
  last_count_on  date,
  asked_due      date,
  flagged        boolean,
  why            text
)
language plpgsql stable security definer set search_path = public as $$
declare
  m_start date := date_trunc('month', coalesce(p_month, public.business_date()))::date;
  m_end   date := (date_trunc('month', coalesce(p_month, public.business_date())) + interval '1 month')::date;
  window_open boolean := public.is_month_end_window();
begin
  if not (public.is_admin() or exists (
        select 1 from public.profiles me
         where me.id = auth.uid() and me.is_active and me.role = 'supervisor'::user_role)) then
    return;
  end if;

  return query
  with team as (
    select p.id, p.full_name
      from public.profiles p
     where p.is_active
       and p.role = 'merchandiser'::user_role
       and public.person_counts_stock(p.id)
       and (public.is_admin() or public.supervises_user(p.id))
  ), done as (
    select u.id as uid, max(u.d) as last_on
      from (
        select c.user_id as id, c.count_date as d from public.store_counts c
         where c.count_date >= m_start and c.count_date < m_end
        union all
        select s.user_id, s.count_date from public.store_count_sheets s
         where s.count_date >= m_start and s.count_date < m_end
      ) u(id, d)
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
  select tm.id, tm.full_name,
         d.last_on is not null,
         d.last_on,
         a.due,
         (d.last_on is null and (window_open or a.due < public.business_date())),
         case
           when d.last_on is not null then null
           when a.due is not null and a.due < public.business_date() then 'Asked for a count due ' || to_char(a.due, 'DD Mon') || ' and has not sent one'
           when window_open then 'No count sent this month (month-end counting is open)'
           else null
         end
    from team tm
    left join done d on d.uid = tm.id
    left join asked a on a.uid = tm.id
   order by (d.last_on is null and (window_open or a.due < public.business_date())) desc, tm.full_name;
end;
$$;
revoke all on function public.count_chase(date) from public, anon;
grant execute on function public.count_chase(date) to authenticated, service_role;

select 'Count chase (0133) installed' as result;
