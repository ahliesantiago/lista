-- Optional alternative name ("also known as") for an item - lets a
-- household member look an item up by a name other than its primary one
-- (brand name, local term, etc.) without renaming the item itself.
alter table public.items add column aka text;
