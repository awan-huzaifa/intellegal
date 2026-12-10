-- Device (logo) images for trademarks, and "Pending" as the default status for new marks.
-- trademarks.device stores the image's path in the private `devices` storage bucket.
-- Safe to run more than once.

-- 1. Private bucket for device images: PNG / JPG / WEBP, up to 5 MB each.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('devices', 'devices', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2. Signed-in staff can upload, view, replace and remove device images.
drop policy if exists "Authenticated upload device images" on storage.objects;
drop policy if exists "Authenticated read device images"   on storage.objects;
drop policy if exists "Authenticated delete device images" on storage.objects;
create policy "Authenticated upload device images" on storage.objects
  for insert to authenticated with check (bucket_id = 'devices');
create policy "Authenticated read device images" on storage.objects
  for select to authenticated using (bucket_id = 'devices');
create policy "Authenticated delete device images" on storage.objects
  for delete to authenticated using (bucket_id = 'devices');

-- 3. New trademarks start as "Pending" unless another status is given.
alter table public.trademarks alter column status set default 'Pending';
