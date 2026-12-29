-- "Is this score accurate?" answers. One answer per learner per scored attempt.
create table if not exists public.score_feedback (
  attempt_id uuid not null references public.speaking_attempts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  verdict text not null check (verdict in ('accurate', 'too_high', 'too_low')),
  created_at timestamptz not null default now(),
  primary key (attempt_id, user_id)
);

alter table public.score_feedback enable row level security;

drop policy if exists score_feedback_own on public.score_feedback;
create policy score_feedback_own on public.score_feedback for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
