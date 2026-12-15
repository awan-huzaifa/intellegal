-- Links each trademark to a client by the client's code (clients.code).
-- Nothing is linked automatically: existing trademarks stay empty until someone picks the client.
-- Run after clients.sql. Safe to run more than once.

alter table public.trademarks
  add column if not exists client_code text
    references public.clients (code)
    on update cascade      -- changing a client's code updates its trademarks
    on delete set null;    -- deleting a client unlinks (doesn't delete) its trademarks

create index if not exists trademarks_client_code_idx on public.trademarks (client_code);
