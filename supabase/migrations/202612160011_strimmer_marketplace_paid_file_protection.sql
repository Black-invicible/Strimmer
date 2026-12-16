drop policy if exists "Public can read published creation files" on storage.objects;
create policy "Public can read free published creation files" on storage.objects
for select to anon, authenticated using (
  bucket_id = 'strimmer-creations'
  and exists (select 1 from public.creations c where c.file_path = objects.name and c.status = 'published' and c.review_status = 'approved' and c.price = 0)
);
create policy "Buyers can read purchased creation files" on storage.objects
for select to authenticated using (
  bucket_id = 'strimmer-creations'
  and exists (
    select 1 from public.creations c
    join public.strimmer_marketplace_orders o on o.creation_id = c.id
    where c.file_path = objects.name and o.buyer_id = auth.uid() and o.status = 'paid'
  )
);
create policy "Purchasers can read purchased creation metadata" on public.creations
for select to authenticated using (
  exists (select 1 from public.strimmer_marketplace_orders o where o.creation_id = creations.id and o.buyer_id = auth.uid() and o.status = 'paid')
);
