-- Run this in Supabase Dashboard -> SQL Editor, then import trademarks_clean.csv
-- into the `trademarks` table (Table Editor -> trademarks -> Insert -> Import data from CSV).

create table if not exists public.trademarks (
  id                uuid primary key default gen_random_uuid(),
  serial_no         integer,
  client            text not null,
  mark              text,
  class             smallint,
  filing_date       date,
  priority_date     date,
  application_no    text,
  show_cause_date   date,
  response_date     date,
  pa_filed_date     date,
  acceptance_date   date,
  publication_date  date,
  tmj_no            text,
  tm11_date         date,
  registration_date date,
  device            text,
  device_title      text,
  goods             text,
  use_since         integer,
  renewed_upto      date,
  remarks           text,
  status            text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists trademarks_client_idx         on public.trademarks (client);
create index if not exists trademarks_application_no_idx on public.trademarks (application_no);
create index if not exists trademarks_status_idx         on public.trademarks (status);

-- Lock the table down: only signed-in users can read/write.
-- Tighten these policies later (e.g. by role) once auth is set up.
alter table public.trademarks enable row level security;

create policy "Authenticated users can read trademarks"
  on public.trademarks for select to authenticated using (true);

create policy "Authenticated users can insert trademarks"
  on public.trademarks for insert to authenticated with check (true);

create policy "Authenticated users can update trademarks"
  on public.trademarks for update to authenticated using (true) with check (true);
