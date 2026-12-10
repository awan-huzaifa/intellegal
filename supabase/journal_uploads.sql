-- Run once in Supabase Dashboard -> SQL Editor.
-- Adds: private storage bucket for journal PDFs + an upload queue the Python worker processes.

-- 1. Private bucket for journal PDFs (100 MB limit per file, PDFs only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('journals', 'journals', false, 104857600, array['application/pdf'])
on conflict (id) do nothing;

create policy "Authenticated upload journal PDFs"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'journals');

create policy "Authenticated read journal PDFs"
  on storage.objects for select to authenticated
  using (bucket_id = 'journals');

-- 2. Upload queue: the web app inserts 'queued' rows, the Python worker processes them
create table if not exists public.journal_uploads (
  id           uuid primary key default gen_random_uuid(),
  file_path    text not null,          -- path inside the 'journals' bucket
  file_name    text not null,          -- original file name
  file_size    bigint,
  status       text not null default 'queued'
               check (status in ('queued', 'processing', 'done', 'failed')),
  message      text,                   -- progress or error message
  journal_id   uuid references public.journals(id) on delete set null,
  stats        jsonb,                  -- entries / matches counts when done
  uploaded_by  uuid default auth.uid() references auth.users(id),
  created_at   timestamptz not null default now(),
  started_at   timestamptz,
  finished_at  timestamptz
);

create index if not exists journal_uploads_status_idx on public.journal_uploads (status, created_at);

alter table public.journal_uploads enable row level security;

create policy "Authenticated read uploads"
  on public.journal_uploads for select to authenticated using (true);

create policy "Authenticated queue uploads"
  on public.journal_uploads for insert to authenticated
  with check (status = 'queued');
