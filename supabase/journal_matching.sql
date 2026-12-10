-- Run this once in Supabase Dashboard -> SQL Editor.
-- Creates: journals, journal_entries, matches.

-- 1. One row per Trade Marks Journal PDF
create table if not exists public.journals (
  id                  uuid primary key default gen_random_uuid(),
  journal_no          integer not null unique,
  journal_date        date,           -- date printed on the journal, e.g. 2026-08-01
  publication_date    date,           -- "Date of Publication" at the end of the PDF
  opposition_deadline date,           -- journal_date + 2 months (TM-5 window)
  file_name           text,
  page_count          integer,
  entry_count         integer,
  created_at          timestamptz not null default now()
);

-- 2. One row per advertised application inside a journal
create table if not exists public.journal_entries (
  id              uuid primary key default gen_random_uuid(),
  journal_id      uuid not null references public.journals(id) on delete cascade,
  application_no  text not null,
  mark            text,             -- null when the mark is a logo only
  class           smallint,         -- class the entry is listed under
  classes         smallint[],       -- all classes covered (international filings can have several)
  goods           text,
  applicant       text,
  filing_date     date,
  agent           text,
  disclaimer      text,
  page_no         integer,          -- PDF page where the entry starts
  created_at      timestamptz not null default now(),
  unique (journal_id, application_no, class)
);

create index if not exists journal_entries_journal_idx on public.journal_entries (journal_id);
create index if not exists journal_entries_appno_idx   on public.journal_entries (application_no);

-- 3. One row per (client trademark, journal entry) pair that scored >= threshold
create table if not exists public.matches (
  id                uuid primary key default gen_random_uuid(),
  trademark_id      uuid not null references public.trademarks(id) on delete cascade,
  journal_entry_id  uuid not null references public.journal_entries(id) on delete cascade,
  score             smallint not null,   -- final score 0-100 (highest of the three below)
  spelling_score    smallint not null,
  sound_score       smallint not null,
  contained_score   smallint not null,
  reason            text not null,       -- 'spelling' | 'sound' | 'contained'
  class_relation    text not null check (class_relation in ('same', 'related', 'other')),
  is_own_mark       boolean not null default false,  -- journal entry is our client's own application
  review_status     text not null default 'pending'
                    check (review_status in ('pending', 'not_conflict', 'oppose', 'common_word')),
  review_notes      text,
  reviewed_at       timestamptz,
  created_at        timestamptz not null default now(),
  unique (trademark_id, journal_entry_id)
);

create index if not exists matches_trademark_idx on public.matches (trademark_id);
create index if not exists matches_entry_idx     on public.matches (journal_entry_id);
create index if not exists matches_status_idx    on public.matches (review_status);

-- Row Level Security: signed-in users can read; only reviews are editable from the app.
-- The Python service uses the service role key, which bypasses RLS for loading data.
alter table public.journals        enable row level security;
alter table public.journal_entries enable row level security;
alter table public.matches         enable row level security;

create policy "Authenticated read journals"
  on public.journals for select to authenticated using (true);
create policy "Authenticated read journal entries"
  on public.journal_entries for select to authenticated using (true);
create policy "Authenticated read matches"
  on public.matches for select to authenticated using (true);
create policy "Authenticated review matches"
  on public.matches for update to authenticated using (true) with check (true);
