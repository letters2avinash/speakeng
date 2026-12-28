-- Reading: each learner's place in a novel (the page mark) and completed reads for stats.
create table if not exists public.reading_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  novel_slug text not null,
  chapter_no int not null check (chapter_no >= 1),
  scroll_px int not null default 0 check (scroll_px >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, novel_slug)
);

create table if not exists public.reading_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('novel_chapter', 'news')),
  item_key text not null,
  words int not null check (words > 0),
  wpm int not null check (wpm between 50 and 1000),
  completed_at timestamptz not null default now(),
  unique (user_id, kind, item_key)
);

alter table public.reading_progress enable row level security;
alter table public.reading_completions enable row level security;

drop policy if exists reading_progress_own on public.reading_progress;
create policy reading_progress_own on public.reading_progress for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists reading_completions_own on public.reading_completions;
create policy reading_completions_own on public.reading_completions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
