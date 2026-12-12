-- Adds Title of device, Goods and Use since to trademarks.
-- Safe to run more than once.

alter table public.trademarks
  add column if not exists device_title text,
  add column if not exists goods        text,
  add column if not exists use_since    integer;
