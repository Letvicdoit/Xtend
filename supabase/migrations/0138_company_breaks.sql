-- =====================================================================
-- XTEND 0138: company breaks (the Christmas holiday and the like).
-- An admin sets a break from a date to a date, with a title. For that
-- stretch every marketer and merchandiser is on break:
--   * their calendars show it, and the staff app says when they resume;
--   * nobody is counted absent, and no clock-in reminders go out
--     (day_kind() says 'break', which is not a working day);
--   * optionally (close_clock_in, on by default) the app does not let
--     them clock in until the break is over.
-- Admins write through set_company_break() / remove_company_break(), both
-- audited. Everyone signed in may read the breaks (staff need to see them).
-- Rerunnable.
-- =====================================================================
create table if not exists public.company_breaks (
  id             uuid primary key default gen_random_uuid(),
  from_date      date not null,
  to_date        date not null,
  title          text not null default 'Holiday break' check (length(btrim(title)) between 1 and 80),
  close_clock_in boolean not null default true,
  created_by     uuid references public.profiles(id) on delete set null,
  created_at     timestamptz not null default now(),
  check (to_date >= from_date),
  check (to_date - from_date <= 60)
);
create index if not exists company_breaks_by_dates on public.company_breaks (from_date, to_date);

alter table public.company_breaks enable row level security;
drop policy if exists company_breaks_read on public.company_breaks;
create policy company_breaks_read on public.company_breaks for select using (auth.uid() is not null);
revoke insert, update, delete, truncate on public.company_breaks from anon, authenticated;
grant select on public.company_breaks to authenticated;

-- The break covering a day, if any (the latest one set when two overlap).
create or replace function public.break_on(p_day date)
returns table (id uuid, title text, from_date date, to_date date, close_clock_in boolean)
language sql stable security definer set search_path = public as $$
  select b.id, b.title, b.from_date, b.to_date, b.close_clock_in
    from public.company_breaks b
   where p_day between b.from_date and b.to_date
   order by b.created_at desc
   limit 1
$$;
revoke all on function public.break_on(date) from public, anon;
grant execute on function public.break_on(date) to authenticated, service_role;

-- What a day is for someone: a company break comes first (it is a day off
-- for everyone), then approved leave, an override, the weekly pattern.
create or replace function public.day_kind(p_user uuid, p_day date)
returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.company_breaks b where p_day between b.from_date and b.to_date)
      then 'break'
    when exists (select 1 from public.leave_requests l
                 where l.user_id = p_user and l.status = 'approved'
                   and p_day between l.from_date and l.to_date)
      then 'leave'
    else coalesce(
      (select case when o.working then 'working' else 'off' end
         from public.schedule_overrides o
        where o.user_id = p_user and o.day = p_day),
      case when extract(dow from p_day)::smallint = any (
             coalesce((select w.days from public.work_patterns w where w.user_id = p_user),
                      public.default_work_days()))
           then 'working' else 'off' end)
  end;
$$;
revoke all on function public.day_kind(uuid, date) from public, anon, authenticated;
grant execute on function public.day_kind(uuid, date) to service_role;

-- Admin: set a break.
create or replace function public.set_company_break(p_from date, p_to date, p_title text, p_close boolean default true)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
  clean text := btrim(coalesce(p_title, ''));
begin
  if not public.is_admin() then
    raise exception 'Only an admin can set a company break';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'The break must end on or after the day it starts';
  end if;
  if p_to - p_from > 60 then
    raise exception 'A break can be at most 60 days';
  end if;
  if p_to < public.business_date() then
    raise exception 'That break is already over';
  end if;
  if clean = '' then clean := 'Holiday break'; end if;
  if length(clean) > 80 then
    raise exception 'Keep the title to 80 characters';
  end if;

  insert into public.company_breaks (from_date, to_date, title, close_clock_in, created_by)
  values (p_from, p_to, clean, coalesce(p_close, true), auth.uid())
  returning id into new_id;

  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'break.set', 'company_breaks', new_id,
          jsonb_build_object('from', p_from, 'to', p_to, 'title', clean, 'close_clock_in', coalesce(p_close, true)));
  return new_id;
end;
$$;
revoke all on function public.set_company_break(date, date, text, boolean) from public, anon;
grant execute on function public.set_company_break(date, date, text, boolean) to authenticated, service_role;

create or replace function public.remove_company_break(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  gone public.company_breaks;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can remove a company break';
  end if;
  delete from public.company_breaks where id = p_id returning * into gone;
  if gone.id is null then
    raise exception 'That break does not exist';
  end if;
  insert into public.audit_log (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'break.remove', 'company_breaks', p_id,
          jsonb_build_object('from', gone.from_date, 'to', gone.to_date, 'title', gone.title));
end;
$$;
revoke all on function public.remove_company_break(uuid) from public, anon;
grant execute on function public.remove_company_break(uuid) to authenticated, service_role;

-- No clock-in during a break that closes it. Only a person clocking
-- themselves in (the office fixing a day acts as someone else). A clock-in
-- saved on the phone before the break and sent during it still goes through.
create or replace function public.attendance_break_guard()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  day date := (new.client_captured_at at time zone 'Africa/Lagos')::date;
  b record;
begin
  if new.type <> 'opening' or auth.uid() is null or new.user_id <> auth.uid() then
    return new;
  end if;
  if day is null or abs(day - public.business_date()) > 2 then
    day := public.business_date();
  end if;
  select * into b from public.break_on(day);
  if b.id is not null and b.close_clock_in then
    raise exception 'The company is on break (%) until %. You can clock in again on %.',
      b.title, to_char(b.to_date, 'FMDay DD FMMonth'), to_char(b.to_date + 1, 'FMDay DD FMMonth');
  end if;
  return new;
end;
$$;
revoke all on function public.attendance_break_guard() from public, anon, authenticated;
drop trigger if exists trg_attendance_break_guard on public.attendance;
create trigger trg_attendance_break_guard
  before insert on public.attendance
  for each row execute function public.attendance_break_guard();

select 'Company breaks (0138) installed' as result;
