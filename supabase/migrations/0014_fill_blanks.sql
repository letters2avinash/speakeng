-- Fill in the blanks practice: dropdown (Reading) and drag and drop (Reading & Writing).
-- Answers live in fill_answers, which no client role can read. Scoring happens on the server.

create table if not exists public.fill_exercises (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('dropdown', 'drag')),
  passage text not null,                       -- blanks are marked [[1]], [[2]] ...
  blank_count int not null check (blank_count > 0),
  options jsonb not null default '[]'::jsonb,  -- dropdown: one list per blank; drag: one word bank
  difficulty text not null default 'core' check (difficulty in ('starter', 'core', 'stretch')),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists fill_exercises_kind_order on public.fill_exercises (kind, sort_order);

create table if not exists public.fill_answers (
  exercise_id uuid not null references public.fill_exercises(id) on delete cascade,
  blank_no int not null,
  answer text not null,
  primary key (exercise_id, blank_no)
);

create table if not exists public.fill_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.fill_exercises(id) on delete cascade,
  score int not null,
  total int not null,
  created_at timestamptz not null default now()
);
create index if not exists fill_attempts_user on public.fill_attempts (user_id, created_at desc);

alter table public.fill_exercises enable row level security;
alter table public.fill_answers enable row level security;
alter table public.fill_attempts enable row level security;

drop policy if exists fill_exercises_read on public.fill_exercises;
create policy fill_exercises_read on public.fill_exercises for select to authenticated using (is_active);

-- No policy on fill_answers: only the service role (server code) can read answers.

drop policy if exists fill_attempts_own on public.fill_attempts;
create policy fill_attempts_own on public.fill_attempts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
