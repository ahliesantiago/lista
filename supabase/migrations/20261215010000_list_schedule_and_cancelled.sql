-- An optional, clearable scheduled date for a list as a whole, and a
-- cancelled state for list items distinct from is_done (e.g. "not needed for
-- now") - kept as its own column rather than folding into is_done since the
-- rest of the app (grocery-list generation, previews, etc.) already reads
-- is_done as a plain boolean and shouldn't need to change meaning.
alter table public.lists add column scheduled_date date;
alter table public.list_items add column is_cancelled boolean not null default false;
