-- lists.updated_at was only ever set at creation - nothing bumped it on
-- edits, so sorting by "most recently updated" (e.g. the dashboard) was
-- really just sorting by creation date. Two triggers keep it honest: one
-- for direct edits to the list row itself, one for any change to its items
-- (add/edit/toggle/delete), since that's activity on the list too.

create or replace function public.touch_updated_at()
returns trigger
set search_path = ''
language plpgsql
security definer
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger lists_touch_updated_at
  before update on public.lists
  for each row execute function public.touch_updated_at();

create or replace function public.touch_list_updated_at_via_item()
returns trigger
set search_path = ''
language plpgsql
security definer
as $$
begin
  if tg_op = 'DELETE' then
    update public.lists set updated_at = now() where id = old.list_id;
    return old;
  end if;
  update public.lists set updated_at = now() where id = new.list_id;
  return new;
end;
$$;

create trigger list_items_touch_list_updated_at
  after insert or update or delete on public.list_items
  for each row execute function public.touch_list_updated_at_via_item();
