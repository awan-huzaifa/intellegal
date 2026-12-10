-- Removes the 1–45 limit on trademarks.class so any class number can be saved.
alter table public.trademarks drop constraint if exists trademarks_class_check;
