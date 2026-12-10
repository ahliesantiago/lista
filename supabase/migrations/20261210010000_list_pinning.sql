-- Lets a list be pinned so it floats to its own section at the top of the
-- lists page (and is prioritized on the dashboard), independent of
-- whatever sort/group/custom-order mode is otherwise selected.
alter table public.lists add column is_pinned boolean not null default false;
