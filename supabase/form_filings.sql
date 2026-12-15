  -- Forms generated from templates (TM-1 etc.), one row per trademark + form + filing date.
  -- `seq` is the form's number among those filed on the same date: the first is 1 ("01"), the next 2 ("02")...
  -- Re-generating the same trademark's form for the same date keeps its number.
  -- Safe to run more than once.

  create table if not exists public.form_filings (
    id           uuid primary key default gen_random_uuid(),
    form         text not null,                       -- e.g. 'TM-1'
    trademark_id uuid not null references public.trademarks (id) on delete cascade,
    filing_date  date not null,
    seq          integer not null check (seq > 0),
    our_ref      text,
    data         jsonb,                               -- the values used, for reference
    created_by   uuid default auth.uid(),
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now(),
    unique (form, filing_date, seq),
    unique (form, trademark_id, filing_date)
  );

  alter table public.form_filings enable row level security;

  drop policy if exists "Authenticated users can read form filings" on public.form_filings;
  create policy "Authenticated users can read form filings"
    on public.form_filings for select to authenticated using (true);

  drop policy if exists "Authenticated users can insert form filings" on public.form_filings;
  create policy "Authenticated users can insert form filings"
    on public.form_filings for insert to authenticated with check (true);

  drop policy if exists "Authenticated users can update form filings" on public.form_filings;
  create policy "Authenticated users can update form filings"
    on public.form_filings for update to authenticated using (true) with check (true);
