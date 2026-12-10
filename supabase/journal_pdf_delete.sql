-- "Delete PDF" on the Journals page: removes only the journal's PDF file from storage
-- (to save space). The journal, its entries, matches and review decisions are kept.
-- Safe to run more than once. Replaces the earlier journal_delete.sql.

-- Records when a PDF was removed, so the page can show "PDF deleted".
alter table public.journal_uploads add column if not exists pdf_deleted_at timestamptz;

-- Journals can no longer be deleted from the app (removes access granted by journal_delete.sql, if it was run).
drop policy if exists "Authenticated delete journals" on public.journals;
drop policy if exists "Authenticated delete uploads" on public.journal_uploads;

-- Allow marking a finished upload's PDF as deleted.
drop policy if exists "Authenticated mark PDF deleted" on public.journal_uploads;
create policy "Authenticated mark PDF deleted"
  on public.journal_uploads for update to authenticated
  using (status = 'done') with check (status = 'done');

-- Allow removing PDFs from the private journals bucket.
drop policy if exists "Authenticated delete journal PDFs" on storage.objects;
create policy "Authenticated delete journal PDFs"
  on storage.objects for delete to authenticated
  using (bucket_id = 'journals');
