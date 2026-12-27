-- 0002: speaking lab, scoring records, daily practice, progress guarantee, leaderboards.
-- Scoring runs on the server (service role). Learners can read only their own attempts and scores.

-- Original task types. Names are invented for SpeakEng and are not the names of any external test.
create table public.speaking_task_types (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  description text not null,
  instructions text not null,
  prep_seconds int not null default 0 check (prep_seconds between 0 and 600),
  max_seconds int not null check (max_seconds between 5 and 300),
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.speaking_questions (
  id uuid primary key default gen_random_uuid(),
  task_type_id uuid not null references public.speaking_task_types(id) on delete cascade,
  prompt_text text not null,
  context_text text not null default '',
  target_keywords text[] not null default '{}',
  difficulty text not null default 'core' check (difficulty in ('starter', 'core', 'stretch')),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index speaking_questions_type_idx on public.speaking_questions(task_type_id) where is_active;

create table public.speaking_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.speaking_questions(id) on delete restrict,
  task_type_id uuid not null references public.speaking_task_types(id) on delete restrict,
  audio_path text not null,
  mime_type text not null check (mime_type in ('audio/wav', 'audio/webm', 'audio/ogg', 'audio/mp4')),
  duration_ms int not null check (duration_ms > 0),
  bytes int not null check (bytes > 0 and bytes <= 4000000),
  mode text not null default 'standard' check (mode in ('standard', 'strict')),
  status text not null default 'queued' check (status in ('queued', 'scored', 'failed')),
  error_code text,
  created_at timestamptz not null default now(),
  scored_at timestamptz
);
create index speaking_attempts_user_idx on public.speaking_attempts(user_id, created_at desc);
create index speaking_attempts_question_idx on public.speaking_attempts(question_id, created_at desc);

create table public.speaking_scores (
  attempt_id uuid primary key references public.speaking_attempts(id) on delete cascade,
  overall int not null check (overall between 0 and 100),
  clarity int not null check (clarity between 0 and 100),
  fluency int not null check (fluency between 0 and 100),
  rhythm_stress int not null check (rhythm_stress between 0 and 100),
  grammar int not null check (grammar between 0 and 100),
  vocabulary int not null check (vocabulary between 0 and 100),
  relevance int not null check (relevance between 0 and 100),
  confidence int not null check (confidence between 0 and 100),
  feedback jsonb not null default '{}'::jsonb,       -- fixes with exact spot, model answer text, notes
  model_answer_audio_path text,
  pronunciation_engine text not null,
  judge_engine text not null,
  is_mock boolean not null default false,
  cost_micro_usd int not null default 0 check (cost_micro_usd >= 0),  -- estimated provider cost in millionths of a dollar
  review_status text not null default 'none' check (review_status in ('none', 'flagged', 'reviewed')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);

create table public.daily_practice (
  user_id uuid not null references public.profiles(id) on delete cascade,
  practice_date date not null,              -- India calendar day (Asia/Kolkata)
  attempts int not null default 0 check (attempts >= 0),
  primary key (user_id, practice_date)
);

create table public.progress_guarantee_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  evidence jsonb not null,
  decided_by uuid references public.profiles(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index guarantee_one_pending on public.progress_guarantee_claims(user_id) where status = 'pending';

-- Each attempt counts toward the day's practice (IST) and the learner's streak.
create or replace function public.record_practice()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Asia/Kolkata')::date;
  v_last date;
  v_streak int;
begin
  -- Abuse cap: at most 200 attempts in any rolling 24 hours per learner.
  if (select count(*) from public.speaking_attempts where user_id = new.user_id and created_at > now() - interval '24 hours') >= 200 then
    raise exception 'DAILY_CAP' using errcode = 'P0001';
  end if;
  insert into public.daily_practice (user_id, practice_date, attempts) values (new.user_id, v_day, 1)
  on conflict (user_id, practice_date) do update set attempts = public.daily_practice.attempts + 1;

  select last_practice_on, streak_days into v_last, v_streak from public.profiles where id = new.user_id;
  if v_last is distinct from v_day then
    v_streak := case when v_last = v_day - 1 then coalesce(v_streak, 0) + 1 else 1 end;
    update public.profiles set last_practice_on = v_day, streak_days = v_streak where id = new.user_id;
  end if;
  return new;
end $$;

create trigger speaking_attempts_practice after insert on public.speaking_attempts
for each row execute function public.record_practice();

-- Duration must fit the task type's limit (plus a small network tolerance).
create or replace function public.check_attempt_duration()
returns trigger language plpgsql stable security definer set search_path = public as $$
declare v_max int;
begin
  select max_seconds into v_max from public.speaking_task_types where id = new.task_type_id and is_active;
  if v_max is null then raise exception 'TASK_INACTIVE' using errcode = 'P0001'; end if;
  if new.duration_ms > (v_max * 1000 + 2000) then raise exception 'TOO_LONG' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.speaking_questions q where q.id = new.question_id and q.task_type_id = new.task_type_id and q.is_active) then
    raise exception 'QUESTION_MISMATCH' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger speaking_attempts_check before insert on public.speaking_attempts
for each row execute function public.check_attempt_duration();

-- ---------------------------------------------------------------------------
-- Leaderboards. Mock scores are excluded so demo data never ranks.
-- Minors appear as "Young learner" (name hidden by default, see DECISIONS.md D-021).
-- ---------------------------------------------------------------------------
create or replace function public.window_start(p_window text)
returns timestamptz language sql immutable as $$
  select case p_window
    when '7d' then now() - interval '7 days'
    when '30d' then now() - interval '30 days'
    else '-infinity'::timestamptz
  end;
$$;

create or replace function public.question_leaderboard(p_question uuid, p_window text default 'all', p_limit int default 50)
returns table (rank int, user_id uuid, display_name text, best_score int, attempts int)
language sql stable security definer set search_path = public as $$
  with per_user as (
    select a.user_id,
           max(s.overall) as best_score,
           count(*)::int as attempts
    from public.speaking_attempts a
    join public.speaking_scores s on s.attempt_id = a.id
    join public.profiles p on p.id = a.user_id and p.deleted_at is null
    where a.question_id = p_question
      and a.status = 'scored'
      and not s.is_mock
      and a.created_at >= public.window_start(p_window)
    group by a.user_id
  )
  select row_number() over (order by pu.best_score desc, pu.attempts asc, pu.user_id)::int,
         pu.user_id,
         case when p.is_minor then 'Young learner' else p.display_name end,
         pu.best_score,
         pu.attempts
  from per_user pu join public.profiles p on p.id = pu.user_id
  order by pu.best_score desc, pu.attempts asc, pu.user_id
  limit greatest(1, least(p_limit, 100));
$$;

-- Overall: each learner's average of their best score per question. Needs at least 3 questions in the window.
create or replace function public.overall_leaderboard(p_window text default 'all', p_limit int default 50)
returns table (rank int, user_id uuid, display_name text, avg_best numeric, questions int)
language sql stable security definer set search_path = public as $$
  with best as (
    select a.user_id, a.question_id, max(s.overall) as best_score
    from public.speaking_attempts a
    join public.speaking_scores s on s.attempt_id = a.id
    where a.status = 'scored' and not s.is_mock and a.created_at >= public.window_start(p_window)
    group by a.user_id, a.question_id
  ),
  agg as (
    select user_id, round(avg(best_score), 1) as avg_best, count(*)::int as questions
    from best group by user_id having count(*) >= 3
  )
  select row_number() over (order by g.avg_best desc, g.questions desc, g.user_id)::int,
         g.user_id,
         case when p.is_minor then 'Young learner' else p.display_name end,
         g.avg_best,
         g.questions
  from agg g join public.profiles p on p.id = g.user_id and p.deleted_at is null
  order by g.avg_best desc, g.questions desc, g.user_id
  limit greatest(1, least(p_limit, 100));
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.speaking_task_types enable row level security;
alter table public.speaking_questions enable row level security;
alter table public.speaking_attempts enable row level security;
alter table public.speaking_scores enable row level security;
alter table public.daily_practice enable row level security;
alter table public.progress_guarantee_claims enable row level security;

create policy task_types_read on public.speaking_task_types for select to anon, authenticated using (is_active or public.is_staff());
create policy task_types_admin on public.speaking_task_types for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy questions_read on public.speaking_questions for select to anon, authenticated using (is_active or public.is_staff());
create policy questions_admin on public.speaking_questions for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy attempts_own_read on public.speaking_attempts for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy attempts_own_insert on public.speaking_attempts for insert to authenticated with check (user_id = auth.uid());

create policy scores_read on public.speaking_scores for select to authenticated using (
  exists (select 1 from public.speaking_attempts a where a.id = attempt_id and (a.user_id = auth.uid() or public.is_staff()))
);
create policy scores_staff_review on public.speaking_scores for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy daily_practice_own on public.daily_practice for select to authenticated using (user_id = auth.uid() or public.is_staff());

create policy guarantee_own_read on public.progress_guarantee_claims for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy guarantee_staff_decide on public.progress_guarantee_claims for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on function public.question_leaderboard(uuid, text, int) from public;
revoke all on function public.overall_leaderboard(text, int) from public;
grant execute on function public.question_leaderboard(uuid, text, int) to anon, authenticated;
grant execute on function public.overall_leaderboard(text, int) to anon, authenticated;
