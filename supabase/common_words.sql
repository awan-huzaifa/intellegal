-- "Common word" decisions: matches the firm won't oppose because the marks only share an
-- ordinary word (MACHINE, SUN, ...). Each decision records which word(s) caused the match,
-- building a list the matching engine can use later. Safe to run more than once.

-- 1. New review decision on matches.
alter table public.matches drop constraint if exists matches_review_status_check;
alter table public.matches add constraint matches_review_status_check
  check (review_status in ('pending', 'not_conflict', 'oppose', 'common_word'));

-- 2. One row per (match, word) the lawyer tagged. Mark names, classes and journal are copied
--    in, so the record survives even if the match itself is later removed.
create table if not exists public.common_word_tags (
  id                uuid primary key default gen_random_uuid(),
  word              text not null check (word = lower(trim(word)) and word <> ''),
  match_id          uuid references public.matches(id) on delete set null,
  client_mark       text,
  published_mark    text,
  client_class      smallint,
  published_classes smallint[],
  journal_no        integer,
  tagged_by         uuid default auth.uid() references auth.users(id),
  created_at        timestamptz not null default now(),
  unique (match_id, word)
);
create index if not exists common_word_tags_word_idx on public.common_word_tags (word);

-- Matches cleared automatically: when a word is tagged on one match, other pending matches whose
-- marks share ONLY that word are cleared too. auto_from = the match the lawyer tagged by hand.
alter table public.common_word_tags add column if not exists auto boolean not null default false;
alter table public.common_word_tags add column if not exists auto_from uuid references public.matches(id) on delete set null;
create index if not exists common_word_tags_auto_from_idx on public.common_word_tags (auto_from);

-- 3. The word list. Only words with status 'approved' will be used by the engine.
create table if not exists public.common_words (
  word         text primary key check (word = lower(trim(word)) and word <> ''),
  status       text not null default 'collecting' check (status in ('collecting', 'approved', 'rejected')),
  notes        text,
  decided_by   uuid references auth.users(id),
  decided_at   timestamptz,
  created_at   timestamptz not null default now()
);

-- 4. Per-word summary for the Common words page (and later, for the engine).
create or replace view public.common_word_stats
with (security_invoker = true) as
select
  w.word,
  w.status,
  w.notes,
  w.decided_at,
  count(t.id)::int                                                    as times_tagged,
  coalesce(array_agg(distinct t.client_class) filter (where t.client_class is not null), '{}') as client_classes,
  max(t.created_at)                                                   as last_tagged_at,
  (count(t.id) filter (where not t.auto))::int                        as times_tagged_by_hand
from public.common_words w
left join public.common_word_tags t on t.word = w.word
group by w.word, w.status, w.notes, w.decided_at;

-- 5. Access for signed-in staff.
alter table public.common_word_tags enable row level security;
alter table public.common_words     enable row level security;

drop policy if exists "Authenticated read tags"   on public.common_word_tags;
drop policy if exists "Authenticated add tags"    on public.common_word_tags;
drop policy if exists "Authenticated remove tags" on public.common_word_tags;
create policy "Authenticated read tags"   on public.common_word_tags for select to authenticated using (true);
create policy "Authenticated add tags"    on public.common_word_tags for insert to authenticated with check (true);
create policy "Authenticated remove tags" on public.common_word_tags for delete to authenticated using (true);

drop policy if exists "Authenticated read words"   on public.common_words;
drop policy if exists "Authenticated add words"    on public.common_words;
drop policy if exists "Authenticated update words" on public.common_words;
create policy "Authenticated read words"   on public.common_words for select to authenticated using (true);
create policy "Authenticated add words"    on public.common_words for insert to authenticated with check (true);
create policy "Authenticated update words" on public.common_words for update to authenticated using (true) with check (true);
