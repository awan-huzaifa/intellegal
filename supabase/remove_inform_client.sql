-- Removes the "Inform client" review option from an existing database.
-- Any match already marked Inform client goes back to Pending for re-review.
update public.matches set review_status = 'pending', reviewed_at = null
where review_status = 'inform_client';

alter table public.matches drop constraint if exists matches_review_status_check;
alter table public.matches add constraint matches_review_status_check
  check (review_status in ('pending', 'not_conflict', 'oppose'));
