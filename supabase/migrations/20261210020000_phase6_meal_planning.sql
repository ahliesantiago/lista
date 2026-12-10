-- Phase 6: meal planning. A meal_plans row schedules a recipe onto a date
-- (optionally a specific meal slot) and can be marked cooked - the same
-- row is also what "last cooked" / cook-frequency reporting will read from
-- later, so there's no separate cook-log table.
create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete cascade,
  recipe_id uuid references public.recipes(id) on delete set null,
  planned_date date not null,
  meal_slot text check (meal_slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  notes text,
  is_cooked boolean not null default false,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.meal_plans enable row level security;

create policy "members manage meal_plans" on public.meal_plans
  for all
  using (space_id in (select public.my_space_ids()))
  with check (space_id in (select public.my_space_ids()));
