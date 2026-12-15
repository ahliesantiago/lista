-- Sort/group choices used to reset on every page load. A list's own
-- checklist display (sort/group) is per-list, same as move_done_to_bottom
-- already is. The /lists and /recipes overview pages have no single list to
-- hang a preference off of, so those go on the account instead, the same way
-- primary_color already does - which is also what makes them follow the
-- user across devices rather than just the one they were set on.
alter table public.lists add column sort_by text;
alter table public.lists add column group_by text;

alter table public.users add column lists_sort_by text;
alter table public.users add column lists_group_by text;
alter table public.users add column recipes_sort_by text;
alter table public.users add column recipes_group_by text;
