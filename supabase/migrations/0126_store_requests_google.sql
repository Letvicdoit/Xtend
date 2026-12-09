-- =====================================================================
-- XTEND migration 0126 — A suggested store is vetted by Google Maps first
--
-- A store a member of staff suggests (0121) is checked with Google Maps
-- before it can be sent: Google must know a store with that name and
-- address, and the pin in the link must be where Google puts it. The check
-- runs on the server (it needs the Google key), so the database no longer
-- takes a request straight from the phone:
--
--   * store_requests gains google_status ('confirmed': Google vouched for it;
--     'unchecked': Google could not be asked, no key or the month's limit),
--     and Google's name, address and spot, and how far the link's pin was;
--   * submit_store_request_vetted(user, ..., status, google): the server's
--     way in (service role only), with the same limits as before (5 waiting,
--     the same store not twice);
--   * submit_store_request(...) stays as a wrapper for tests and cannot be
--     called from a phone any more.
--
-- Rerunnable.
-- =====================================================================

alter table public.store_requests add column if not exists google_status text not null default 'unchecked';
alter table public.store_requests drop constraint if exists store_requests_google_status_check;
alter table public.store_requests add constraint store_requests_google_status_check check (google_status in ('confirmed', 'unchecked'));
alter table public.store_requests add column if not exists google_name text;
alter table public.store_requests add column if not exists google_address text;
alter table public.store_requests add column if not exists google_lat double precision;
alter table public.store_requests add column if not exists google_lng double precision;
alter table public.store_requests add column if not exists google_distance_m integer;

create or replace function public.submit_store_request_vetted(
  p_user uuid, p_name text, p_address text, p_link text, p_lat double precision, p_lng double precision,
  p_google_status text default 'unchecked', p_google jsonb default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  nm text := btrim(coalesce(p_name, ''));
  ad text := btrim(coalesce(p_address, ''));
  status text := coalesce(p_google_status, 'unchecked');
  new_id uuid;
begin
  if p_user is null or not exists (
    select 1 from public.profiles p where p.id = p_user and p.is_active and public.is_field_role(p.role)
  ) then
    raise exception 'Only field staff can suggest a store';
  end if;
  if not public.store_requests_enabled() then
    raise exception 'Suggesting a store is switched off right now';
  end if;
  if length(nm) < 2 or length(nm) > 160 then
    raise exception 'Type the store''s name';
  end if;
  if length(ad) < 3 or length(ad) > 400 then
    raise exception 'Type the store''s address';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'The map link did not give a position';
  end if;
  if status not in ('confirmed', 'unchecked') then
    raise exception 'Unknown Google check result';
  end if;
  if status = 'confirmed' and (p_google is null or p_google->>'lat' is null or p_google->>'lng' is null) then
    raise exception 'A store Google confirmed needs Google''s spot';
  end if;
  if (select count(*) from public.store_requests r where r.user_id = p_user and r.status = 'pending') >= 5 then
    raise exception 'You already have 5 stores waiting for the office. Wait for an answer first';
  end if;
  if exists (select 1 from public.store_requests r
             where r.user_id = p_user and r.status = 'pending'
               and public.store_name_key(r.name) = public.store_name_key(nm)) then
    raise exception 'You already sent that store. The office has not answered yet';
  end if;
  insert into public.store_requests (user_id, name, address, map_link, lat, lng,
                                     google_status, google_name, google_address, google_lat, google_lng, google_distance_m)
  values (p_user, nm, ad, left(p_link, 2000), p_lat, p_lng,
          status,
          left(p_google->>'name', 200), left(p_google->>'address', 400),
          (p_google->>'lat')::double precision, (p_google->>'lng')::double precision,
          nullif(p_google->>'distance_m', '')::integer)
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.submit_store_request_vetted(uuid, text, text, text, double precision, double precision, text, jsonb) from public, anon, authenticated;
grant execute on function public.submit_store_request_vetted(uuid, text, text, text, double precision, double precision, text, jsonb) to service_role;

-- Kept for tests: the same rules, for the signed-in person, always "unchecked". No longer open to phones.
create or replace function public.submit_store_request(
  p_name text, p_address text, p_link text, p_lat double precision, p_lng double precision
) returns uuid
language sql security definer set search_path = public as $$
  select public.submit_store_request_vetted(auth.uid(), p_name, p_address, p_link, p_lat, p_lng, 'unchecked', null)
$$;
revoke all on function public.submit_store_request(text, text, text, double precision, double precision) from public, anon, authenticated;

select 'Store requests vetted by Google (0126) installed' as result;
