-- Allows signed-in staff to delete a journal from the app (Journals page).
-- Deleting a journal cascades to its journal_entries and their matches (existing foreign keys).
-- The app also deletes the journal's upload records and the PDF in storage, which need these policies.

drop policy if exists "Authenticated delete journals" on public.journals;
create policy "Authenticated delete journals"
  on public.journals for delete to authenticated using (true);

drop policy if exists "Authenticated delete uploads" on public.journal_uploads;
create policy "Authenticated delete uploads"
  on public.journal_uploads for delete to authenticated
  using (status in ('done', 'failed'));  -- never delete a job the worker is still on

drop policy if exists "Authenticated delete journal PDFs" on storage.objects;
create policy "Authenticated delete journal PDFs"
  on storage.objects for delete to authenticated
  using (bucket_id = 'journals');
