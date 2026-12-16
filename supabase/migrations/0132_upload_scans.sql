-- =====================================================================
-- XTEND 0132: every uploaded file is checked.
-- Photos, PDFs, Word and Excel files go from the phone straight to storage.
-- A scheduled job (upload-scan, every 5 minutes) now opens each new file
-- and checks it really is what it says, is not damaged, and carries nothing
-- harmful (src/lib/upload-scan.ts). A refused file is removed from storage
-- and recorded here; the office is told on System → Problems and in the
-- audit log. Staff are never told.
--   * upload_scans: one row per file looked at (admins read; the server writes);
--   * uploads_to_scan(limit): files in our folders not yet looked at (server only);
--   * record_upload_scan(...): the server writes a verdict (server only).
-- Rerunnable.
-- =====================================================================
create table if not exists public.upload_scans (
  id          uuid primary key default gen_random_uuid(),
  bucket      text not null,
  name        text not null,
  verdict     text not null check (verdict in ('clean', 'rejected')),
  kind        text,
  reason      text check (reason is null or length(reason) <= 300),
  size_bytes  bigint,
  scanned_at  timestamptz not null default now(),
  unique (bucket, name)
);
create index if not exists upload_scans_rejected on public.upload_scans (scanned_at desc) where verdict = 'rejected';

alter table public.upload_scans enable row level security;
drop policy if exists upload_scans_admin_read on public.upload_scans;
create policy upload_scans_admin_read on public.upload_scans for select using (public.is_admin());
revoke all on public.upload_scans from anon, authenticated;
grant select on public.upload_scans to authenticated;

-- New files (a week back at most) that have no verdict yet, oldest first.
create or replace function public.uploads_to_scan(p_limit integer default 100)
returns table (bucket text, name text, mimetype text, size_bytes bigint)
language sql stable security definer set search_path = public as $$
  select o.bucket_id, o.name, o.metadata->>'mimetype', nullif(o.metadata->>'size', '')::bigint
    from storage.objects o
   where o.bucket_id in ('selfies', 'reports', 'report-files', 'avatars', 'message-files')
     and o.created_at > now() - interval '7 days'
     and not exists (select 1 from public.upload_scans s where s.bucket = o.bucket_id and s.name = o.name)
   order by o.created_at
   limit greatest(1, least(coalesce(p_limit, 100), 500))
$$;
revoke all on function public.uploads_to_scan(integer) from public, anon, authenticated;
grant execute on function public.uploads_to_scan(integer) to service_role;

create or replace function public.record_upload_scan(
  p_bucket text, p_name text, p_verdict text, p_kind text, p_reason text, p_size bigint
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_verdict not in ('clean', 'rejected') then
    raise exception 'Unknown verdict';
  end if;
  insert into public.upload_scans (bucket, name, verdict, kind, reason, size_bytes)
  values (p_bucket, p_name, p_verdict, p_kind, left(p_reason, 300), p_size)
  on conflict (bucket, name) do update
     set verdict = excluded.verdict, kind = excluded.kind, reason = excluded.reason,
         size_bytes = excluded.size_bytes, scanned_at = now();
  if p_verdict = 'rejected' then
    insert into public.audit_log (actor_id, action, target_table, target_id, meta)
    values (null, 'upload.rejected', 'storage.objects', null,
            jsonb_build_object('bucket', p_bucket, 'name', p_name, 'reason', left(p_reason, 300), 'kind', p_kind));
  end if;
end;
$$;
revoke all on function public.record_upload_scan(text, text, text, text, text, bigint) from public, anon, authenticated;
grant execute on function public.record_upload_scan(text, text, text, text, text, bigint) to service_role;

-- Where Supabase checks size and type itself, say so too (the local test stand-in has no such columns).
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'storage' and table_name = 'buckets' and column_name = 'file_size_limit') then
    execute $q$update storage.buckets set file_size_limit = 3145728 where id in ('selfies', 'avatars') and (file_size_limit is null or file_size_limit > 3145728)$q$;
    execute $q$update storage.buckets set file_size_limit = 10485760 where id in ('reports', 'report-files', 'message-files') and (file_size_limit is null or file_size_limit > 10485760)$q$;
  end if;
end $$;

select 'Upload scans (0132) installed' as result;
