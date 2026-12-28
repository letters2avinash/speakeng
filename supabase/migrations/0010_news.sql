-- Daily news (rewritten in our own words) and AI editorials, shown on the reading page.
create table if not exists public.news_items (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  kind text not null check (kind in ('national', 'international', 'editorial')),
  slug text not null,
  title text not null,
  body text not null,
  source_name text,
  source_url text,
  words int not null check (words > 0),
  created_at timestamptz not null default now(),
  unique (day, slug)
);

alter table public.news_items enable row level security;

drop policy if exists news_items_read on public.news_items;
create policy news_items_read on public.news_items for select to authenticated using (true);
