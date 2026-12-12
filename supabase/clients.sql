-- Client directory (from new-data.csv). Run in Supabase Dashboard -> SQL Editor,
-- then load the data with:  api\.venv\Scripts\python api\import_clients.py
-- Safe to run more than once.

create table if not exists public.clients (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,          -- e.g. A001
  name        text not null,
  nationality text,
  address     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists clients_name_idx on public.clients (lower(name));

alter table public.clients enable row level security;

drop policy if exists "Authenticated users can read clients" on public.clients;
create policy "Authenticated users can read clients"
  on public.clients for select to authenticated using (true);

drop policy if exists "Authenticated users can insert clients" on public.clients;
create policy "Authenticated users can insert clients"
  on public.clients for insert to authenticated with check (true);

drop policy if exists "Authenticated users can update clients" on public.clients;
create policy "Authenticated users can update clients"
  on public.clients for update to authenticated using (true) with check (true);
