-- =====================================================================
-- XTEND 0136: a count copied from last month tells the supervisor.
-- Counts are monthly. check_store_count (0040) already flagged a count in
-- which EVERY figure matched the previous one. It now also flags one where
-- at least 80% of the products (and at least 5) have exactly the same stock
-- as the previous count, with a plain summary. The flag is medium, so the
-- person's supervisor and admins are notified at once (flag alerts, 036).
-- Flags never refuse a count. Rerunnable.
-- =====================================================================
create or replace function public.check_store_count(p_outlet_id uuid, today date)
returns void
language plpgsql security definer set search_path = public as $$
declare
  missing jsonb;
begin
  -- A correction later the same day replaces today's flags rather than adding more.
  delete from public.integrity_flags
  where user_id = auth.uid() and outlet_id = p_outlet_id and flag_date = today
    and kind like 'count_%' and reviewed_at is null;

  with cur as (
    select c.product_id, c.in_store, c.sold from public.store_counts c
    where c.user_id = auth.uid() and c.outlet_id = p_outlet_id and c.count_date = today
  ), prev as (
    select distinct on (c.product_id) c.product_id, c.in_store, c.sold
    from public.store_counts c
    where c.user_id = auth.uid() and c.outlet_id = p_outlet_id and c.count_date < today
    order by c.product_id, c.count_date desc
  )
  select jsonb_agg(jsonb_build_object(
           'product', pr.name, 'last_left', prev.in_store, 'sold', cur.sold,
           'expected_left', prev.in_store - cur.sold, 'left', cur.in_store,
           'missing', prev.in_store - cur.sold - cur.in_store))
    into missing
  from cur join prev using (product_id) join public.products pr on pr.id = cur.product_id
  -- Fewer units than last time minus what was sold: stock went somewhere.
  -- More is fine: that is a delivery.
  where prev.in_store - cur.sold - cur.in_store > greatest(2, 0.1 * prev.in_store);

  if missing is not null then
    insert into public.integrity_flags (user_id, kind, severity, summary, detail, outlet_id)
    values (auth.uid(), 'count_units_missing', 'high',
            format('%s product(s) have fewer units left than the last count minus sales',
                   jsonb_array_length(missing)),
            jsonb_build_object('products', missing), p_outlet_id);
  end if;

  if (select count(*) from public.store_counts c
      where c.user_id = auth.uid() and c.outlet_id = p_outlet_id and c.count_date = today) >= 2
     and not exists (
       select 1 from public.store_counts cur
       where cur.user_id = auth.uid() and cur.outlet_id = p_outlet_id and cur.count_date = today
         and not exists (
           select 1 from public.store_counts prev
           where prev.user_id = cur.user_id and prev.outlet_id = cur.outlet_id
             and prev.product_id = cur.product_id and prev.in_store = cur.in_store
             and prev.sold = cur.sold
             and prev.count_date = (select max(p2.count_date) from public.store_counts p2
                                    where p2.user_id = cur.user_id and p2.outlet_id = cur.outlet_id
                                      and p2.count_date < today)))
  then
    insert into public.integrity_flags (user_id, kind, severity, summary, outlet_id)
    values (auth.uid(), 'count_identical', 'medium',
            'Every number is exactly the same as the previous count', p_outlet_id);
  end if;

  -- 0136: mostly the same as last time. Counts are monthly, so a count whose
  -- stock figures are the same as the previous count's for most products is
  -- very likely copied. Products with nothing on either count do not
  -- count (zero stays zero). Skipped when everything matched (flagged above).
  declare
    same_n integer;
    both_n integer;
    prev_day date;
  begin
    select max(p2.count_date) into prev_day from public.store_counts p2
     where p2.user_id = auth.uid() and p2.outlet_id = p_outlet_id and p2.count_date < today;
    if prev_day is not null then
      select count(*) filter (where cur.in_store = prev.in_store), count(*)
        into same_n, both_n
        from public.store_counts cur
        join public.store_counts prev
          on prev.user_id = cur.user_id and prev.outlet_id = cur.outlet_id
         and prev.product_id = cur.product_id and prev.count_date = prev_day
       where cur.user_id = auth.uid() and cur.outlet_id = p_outlet_id and cur.count_date = today
         and (cur.in_store > 0 or prev.in_store > 0);
      if both_n >= 5 and same_n >= ceil(both_n * 0.8)
         and not exists (select 1 from public.integrity_flags f
                          where f.user_id = auth.uid() and f.outlet_id = p_outlet_id
                            and f.flag_date = today and f.kind = 'count_identical' and f.reviewed_at is null) then
        insert into public.integrity_flags (user_id, kind, severity, summary, detail, outlet_id)
        values (auth.uid(), 'count_identical', 'medium',
                format('%s of %s products have exactly the same stock as the count on %s', same_n, both_n, to_char(prev_day, 'DD Mon YYYY')),
                jsonb_build_object('same', same_n, 'compared', both_n, 'previous_count', prev_day), p_outlet_id);
      end if;
    end if;
  end;

  if (select count(*) from public.store_counts c
      where c.user_id = auth.uid() and c.outlet_id = p_outlet_id and c.count_date = today) >= 4
     and not exists (
       select 1 from public.store_counts c
       where c.user_id = auth.uid() and c.outlet_id = p_outlet_id and c.count_date = today
         and (c.in_store % 10 <> 0 or c.sold % 10 <> 0))
     and exists (
       select 1 from public.store_counts c
       where c.user_id = auth.uid() and c.outlet_id = p_outlet_id and c.count_date = today
         and (c.in_store > 0 or c.sold > 0))
  then
    insert into public.integrity_flags (user_id, kind, severity, summary, outlet_id)
    values (auth.uid(), 'count_round_numbers', 'low',
            'Every number in the count is a multiple of 10', p_outlet_id);
  end if;
end;
$$;

revoke all on function public.check_store_count(uuid, date) from public, anon, authenticated;

select 'Copied-count flag (0136) installed' as result;
