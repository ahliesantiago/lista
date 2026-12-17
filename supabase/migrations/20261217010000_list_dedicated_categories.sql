-- Lists get their own dedicated, hierarchical categories, fully separate
-- from the shared items taxonomy - same reasoning, and same shape, as
-- recipes' split out in recipe_taxonomy_and_locations.sql. The old
-- list_categories table (a join table pointing at the shared `categories`
-- table) is dropped and replaced by a new list_categories table that is
-- itself the category definition (mirrors recipe_categories), plus a new
-- list_category_links join table (mirrors recipe_category_links).
--
-- Any category a list is currently linked to - and that category's parent,
-- if it's a subcategory, so the hierarchy stays valid even when the parent
-- itself isn't directly linked to any list - is copied into the new
-- dedicated set by name, so existing lists don't lose their categorization.
-- From here on the two taxonomies are independent and can diverge freely.

create temporary table _list_category_backfill as
with used as (
  select distinct c.id, c.space_id, c.name, c.parent_id
  from public.categories c
  join public.list_categories lc on lc.category_id = c.id
),
used_with_parents as (
  select id, space_id, name, parent_id from used
  union
  select p.id, p.space_id, p.name, p.parent_id
  from public.categories p
  join used u on u.parent_id = p.id
)
select id as old_id, space_id, name, parent_id as old_parent_id, gen_random_uuid() as new_id
from used_with_parents;

create temporary table _list_category_link_backfill as
select lc.list_id, b.new_id as category_id
from public.list_categories lc
join _list_category_backfill b on b.old_id = lc.category_id;

drop table public.list_categories;

create table public.list_categories (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete cascade,
  name text not null,
  parent_id uuid references public.list_categories(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index list_categories_space_id_name_key
  on public.list_categories (space_id, name)
  where deleted_at is null;

insert into public.list_categories (id, space_id, name, parent_id)
select
  b.new_id,
  b.space_id,
  b.name,
  (select p.new_id from _list_category_backfill p where p.old_id = b.old_parent_id)
from _list_category_backfill b;

create table public.list_category_links (
  list_id uuid not null references public.lists(id) on delete cascade,
  category_id uuid not null references public.list_categories(id) on delete cascade,
  primary key (list_id, category_id)
);

insert into public.list_category_links (list_id, category_id)
select list_id, category_id from _list_category_link_backfill;

drop table _list_category_link_backfill;
drop table _list_category_backfill;

alter table public.list_categories enable row level security;
alter table public.list_category_links enable row level security;

create policy "members manage list_categories" on public.list_categories
  for all
  using (space_id in (select public.my_space_ids()))
  with check (space_id in (select public.my_space_ids()));

create policy "members manage list_category_links" on public.list_category_links
  for all
  using (exists (
    select 1 from public.lists l
    where l.id = list_category_links.list_id
    and l.space_id in (select public.my_space_ids())
  ))
  with check (exists (
    select 1 from public.lists l
    where l.id = list_category_links.list_id
    and l.space_id in (select public.my_space_ids())
  ));
