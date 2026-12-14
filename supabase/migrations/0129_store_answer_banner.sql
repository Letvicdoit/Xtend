-- ---------------------------------------------------------------------
-- XTEND 0129: staff see the answer to a store they suggested.
-- A push can miss a phone (no device, app open, push off), so the home
-- screen also shows "Your store was approved" until they dismiss it.
-- ---------------------------------------------------------------------
alter table public.store_requests add column if not exists answer_seen_at timestamptz;

-- Answers (approved or not added) from the last 14 days not yet dismissed.
create or replace function public.my_store_answers()
returns table (id uuid, name text, status text, decision_note text, decided_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select r.id, r.name, r.status, r.decision_note, r.decided_at
    from public.store_requests r
   where r.user_id = auth.uid()
     and r.status in ('approved', 'rejected')
     and r.answer_seen_at is null
     and r.decided_at > now() - interval '14 days'
   order by r.decided_at desc
   limit 10
$$;

create or replace function public.mark_store_answers_seen()
returns void
language sql
security definer
set search_path = public
as $$
  update public.store_requests
     set answer_seen_at = now()
   where user_id = auth.uid() and answer_seen_at is null
     and status in ('approved', 'rejected')
$$;

revoke all on function public.my_store_answers() from public, anon;
revoke all on function public.mark_store_answers_seen() from public, anon;
grant execute on function public.my_store_answers() to authenticated;
grant execute on function public.mark_store_answers_seen() to authenticated;

-- The home screen refreshes the moment the office answers.
drop trigger if exists realtime_broadcast on public.store_requests;
create trigger realtime_broadcast after insert or update or delete on public.store_requests
  for each row execute function public.realtime_notify_field_owner();
