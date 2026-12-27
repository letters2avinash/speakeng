set check_function_bodies = off;
-- 0001: identity, age and consent, team members, LMS.
-- Every table has RLS enabled. Policies are the only access path for anon/authenticated roles.
-- Service role (server-side only) bypasses RLS and is used for payments, webhooks and admin jobs.

-- ---------------------------------------------------------------------------
-- Helper functions (security definer, fixed search_path)
-- ---------------------------------------------------------------------------
create or replace function public.app_role(uid uuid default auth.uid())
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select p.role from public.profiles p where p.id = uid and p.deleted_at is null), 'anon');
$$;

create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select public.app_role(uid) = 'admin';
$$;

create or replace function public.is_staff(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select public.app_role(uid) in ('admin', 'moderator');
$$;

create or replace function public.is_team(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select public.app_role(uid) in ('admin', 'team');
$$;

create or replace function public.is_minor(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_minor from public.profiles p where p.id = uid), false);
$$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique check (handle is null or handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  bio text check (bio is null or char_length(bio) <= 300),
  avatar_path text,
  cover_path text,
  level text not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced')),
  role text not null default 'learner' check (role in ('learner', 'team', 'moderator', 'admin')),
  -- Self-declared age band. under_13 is refused at sign-up by handle_new_user().
  age_band text not null check (age_band in ('13_17', '18_plus')),
  is_minor boolean not null default false,
  consent_status text not null default 'not_required' check (consent_status in ('not_required', 'pending', 'verified', 'revoked')),
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  preferred_vernacular text check (preferred_vernacular in ('hi', 'bn', 'mr', 'gu', 'pa', 'or', 'ta', 'te', 'kn', 'ml', 'ur', 'as')),
  ui_locale text not null default 'en' check (ui_locale in ('en', 'hi', 'bn', 'mr', 'gu', 'pa', 'or', 'ta', 'te', 'kn', 'ml', 'ur', 'as')),
  streak_days int not null default 0 check (streak_days >= 0),
  last_practice_on date,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint minor_consent check (not is_minor or consent_status <> 'not_required')
);

-- Guardian consent records. Separate table so guardian contact details never reach public profile reads.
create table public.guardian_consents (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.profiles(id) on delete cascade,
  guardian_email text not null check (position('@' in guardian_email) > 1),
  token_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'revoked', 'expired')),
  requested_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  verified_at timestamptz
);
create index guardian_consents_child_idx on public.guardian_consents(child_id);

-- Keep privileged columns out of reach of the user. Only admins (or the trigger itself) change them.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql  as $$
begin
  if not public.is_admin(auth.uid()) and current_user not in ('postgres', 'service_role') then
    new.role := old.role;
    new.is_minor := old.is_minor;
    new.age_band := old.age_band;
    new.consent_status := old.consent_status;
    new.streak_days := old.streak_days;
    new.last_practice_on := old.last_practice_on;
  end if;
  -- Minors are private by default and cannot switch to public.
  if new.is_minor then
    new.visibility := 'private';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_protect before update on public.profiles
for each row execute function public.protect_profile_columns();

-- Creates the profile on sign-up. Refuses under-13 and anything not in the allowed bands.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_band text := coalesce(new.raw_user_meta_data ->> 'age_band', '');
  v_minor boolean;
  v_vern text := nullif(new.raw_user_meta_data ->> 'preferred_vernacular', '');
begin
  if v_band not in ('13_17', '18_plus') then
    raise exception 'AGE_NOT_ELIGIBLE' using errcode = 'P0001';
  end if;
  v_minor := v_band = '13_17';
  insert into public.profiles (id, display_name, age_band, is_minor, consent_status, visibility, preferred_vernacular)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), 'Learner'), 60),
    v_band,
    v_minor,
    case when v_minor then 'pending' else 'not_required' end,
    case when v_minor then 'private' else 'public' end,
    v_vern
  );
  if v_minor then
    insert into public.guardian_consents (child_id, guardian_email, token_hash)
    values (new.id, lower(new.raw_user_meta_data ->> 'guardian_email'), coalesce(new.raw_user_meta_data ->> 'guardian_token_hash', 'pending'));
  end if;
  return new;
end $$;

-- auth.users exists on Supabase. The migration test shim creates a stand-in with the same name.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Social graph: blocks, follows, friendships, requests, teacher subscriptions.
create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);
create unique index friend_requests_open_idx on public.friend_requests(requester_id, addressee_id) where status = 'pending';

-- One row per friendship, stored with the lower uuid first so the pair is unique.
create table public.friendships (
  user_low uuid not null references public.profiles(id) on delete cascade,
  user_high uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_low, user_high),
  check (user_low < user_high)
);

create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followee_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table public.teacher_subscriptions (
  subscriber_id uuid not null references public.profiles(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (subscriber_id, teacher_id)
);

create or replace function public.is_friend(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.friendships f
    where f.user_low = least(a, b) and f.user_high = greatest(a, b)
  );
$$;

create or replace function public.is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.blocks x
    where (x.blocker_id = a and x.blocked_id = b) or (x.blocker_id = b and x.blocked_id = a)
  );
$$;

-- Accepting a friend request creates the friendship row.
create or replace function public.accept_friend_request(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r public.friend_requests%rowtype;
begin
  select * into r from public.friend_requests where id = p_request for update;
  if not found or r.addressee_id <> auth.uid() or r.status <> 'pending' then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  update public.friend_requests set status = 'accepted', responded_at = now() where id = p_request;
  insert into public.friendships (user_low, user_high)
  values (least(r.requester_id, r.addressee_id), greatest(r.requester_id, r.addressee_id))
  on conflict do nothing;
end $$;

-- ---------------------------------------------------------------------------
-- Team members (teachers who lead webinars and sessions)
-- ---------------------------------------------------------------------------
create table public.team_members (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  title text not null,
  skills text[] not null default '{}',
  bio text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- LMS: courses > modules > lessons, exercises, quizzes, progress, certificates
-- ---------------------------------------------------------------------------
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  description text not null default '',
  category text not null check (category in ('grammar', 'vocabulary', 'sentence_structure')),
  level text not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced')),
  access_tier text not null default 'free' check (access_tier in ('free', 'plus', 'programme')),
  is_published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  sort_order int not null default 0,
  is_published boolean not null default false
);
create index modules_course_idx on public.modules(course_id, sort_order);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  -- Unlisted YouTube video id (11 chars). Null while the lesson is a text-only lesson.
  youtube_video_id text check (youtube_video_id is null or youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  body_md text not null default '',
  notes_path text,            -- object path in the private "lesson-notes" bucket (PDF)
  duration_seconds int not null default 0 check (duration_seconds >= 0),
  sort_order int not null default 0,
  is_published boolean not null default false,
  unique (module_id, slug)
);
create index lessons_module_idx on public.lessons(module_id, sort_order);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  kind text not null check (kind in ('fill_blank', 'mcq', 'reorder', 'rewrite')),
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  explanation text not null default '',
  sort_order int not null default 0
);

-- Answer keys sit in their own table: learners never read them. Grading runs in grade_exercise().
create table public.exercise_keys (
  exercise_id uuid primary key references public.exercises(id) on delete cascade,
  answer jsonb not null
);
create index exercises_lesson_idx on public.exercises(lesson_id, sort_order);

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references public.lessons(id) on delete cascade,
  pass_mark_pct int not null default 70 check (pass_mark_pct between 1 and 100)
);

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  sort_order int not null default 0
);

-- Correct answers live apart from questions. Only staff can read them. Scoring runs in submit_quiz().
create table public.quiz_answer_keys (
  question_id uuid primary key references public.quiz_questions(id) on delete cascade,
  correct_index int not null check (correct_index >= 0)
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  score_pct int not null check (score_pct between 0 and 100),
  passed boolean not null,
  created_at timestamptz not null default now()
);
create index quiz_attempts_user_idx on public.quiz_attempts(user_id, quiz_id);

create table public.lesson_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  code text unique not null,
  issued_at timestamptz not null default now(),
  unique (user_id, course_id)
);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.guardian_consents enable row level security;
alter table public.blocks enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.follows enable row level security;
alter table public.teacher_subscriptions enable row level security;
alter table public.team_members enable row level security;
alter table public.courses enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.exercises enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_answer_keys enable row level security;
alter table public.exercise_keys enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.certificates enable row level security;

-- Profiles: self always; others only when public, not blocked either way, and not deleted.
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid()
  or (deleted_at is null and visibility = 'public' and not public.is_blocked(auth.uid(), id))
  or (deleted_at is null and public.is_friend(auth.uid(), id))
  or public.is_staff()
);
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Guardian consent: visible to the child and staff only. Writes happen server-side (service role).
create policy guardian_consents_select on public.guardian_consents for select to authenticated
  using (child_id = auth.uid() or public.is_staff());

-- Blocks: owner manages their own list.
create policy blocks_owner on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create policy friend_requests_party on public.friend_requests for select to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid() or public.is_staff());
create policy friend_requests_send on public.friend_requests for insert to authenticated
  with check (requester_id = auth.uid() and not public.is_blocked(auth.uid(), addressee_id));
create policy friend_requests_cancel on public.friend_requests for update to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid())
  with check (requester_id = auth.uid() or addressee_id = auth.uid());

create policy friendships_party on public.friendships for select to authenticated
  using (user_low = auth.uid() or user_high = auth.uid() or public.is_staff());
create policy friendships_remove on public.friendships for delete to authenticated
  using (user_low = auth.uid() or user_high = auth.uid());

create policy follows_read on public.follows for select to authenticated using (true);
create policy follows_own on public.follows for insert to authenticated
  with check (follower_id = auth.uid() and not public.is_blocked(auth.uid(), followee_id));
create policy follows_delete on public.follows for delete to authenticated using (follower_id = auth.uid());

create policy teacher_subs_own on public.teacher_subscriptions for all to authenticated
  using (subscriber_id = auth.uid()) with check (subscriber_id = auth.uid());

-- Team members: public list of active teachers. Only admins change them.
create policy team_members_read on public.team_members for select to anon, authenticated using (active or public.is_admin());
create policy team_members_admin on public.team_members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Courses and content: published rows are public to anon and authenticated. Admins see everything.
create policy courses_read on public.courses for select to anon, authenticated using (is_published or public.is_staff());
create policy courses_admin on public.courses for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy modules_read on public.modules for select to anon, authenticated using (
  is_published or public.is_staff()
);
create policy modules_admin on public.modules for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy lessons_read on public.lessons for select to anon, authenticated using (
  is_published or public.is_staff()
);
create policy lessons_admin on public.lessons for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Exercises and quiz questions: readable for published lessons. Answer keys are separate tables.
create policy exercise_keys_staff on public.exercise_keys for select to authenticated using (public.is_staff());
create policy exercise_keys_admin on public.exercise_keys for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy exercises_read on public.exercises for select to authenticated using (
  exists (select 1 from public.lessons l where l.id = lesson_id and (l.is_published or public.is_staff()))
);
create policy exercises_admin on public.exercises for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy quizzes_read on public.quizzes for select to authenticated using (
  exists (select 1 from public.lessons l where l.id = lesson_id and (l.is_published or public.is_staff()))
);
create policy quizzes_admin on public.quizzes for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy quiz_questions_read on public.quiz_questions for select to authenticated using (
  exists (select 1 from public.quizzes q join public.lessons l on l.id = q.lesson_id
          where q.id = quiz_id and (l.is_published or public.is_staff()))
);
create policy quiz_questions_admin on public.quiz_questions for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy quiz_answer_keys_staff on public.quiz_answer_keys for select to authenticated using (public.is_staff());
create policy quiz_answer_keys_admin on public.quiz_answer_keys for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy quiz_attempts_own on public.quiz_attempts for select to authenticated
  using (user_id = auth.uid() or public.is_staff());

create policy lesson_progress_own on public.lesson_progress for select to authenticated
  using (user_id = auth.uid() or public.is_staff());

-- Certificates are public so they can be verified by code. Inserts are server-side only.
create policy certificates_read on public.certificates for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Learning functions: every write that affects progress goes through these.
-- ---------------------------------------------------------------------------

-- Lesson order across a course: lessons are unlocked in sequence (module order, then lesson order).
create or replace function public.lesson_sequence(p_course uuid)
returns table (lesson_id uuid, seq int) language sql stable security definer set search_path = public as $$
  select l.id, row_number() over (order by m.sort_order, m.id, l.sort_order, l.id)::int
  from public.lessons l
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course and l.is_published and m.is_published;
$$;

-- Unlock rule: a lesson is open when it is the first one, or the previous lesson in sequence is completed.
create or replace function public.is_lesson_unlocked(p_user uuid, p_lesson uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_course uuid;
  v_seq int;
  v_prev uuid;
begin
  select m.course_id into v_course from public.lessons l join public.modules m on m.id = l.module_id where l.id = p_lesson;
  if v_course is null then return false; end if;
  select seq into v_seq from public.lesson_sequence(v_course) where lesson_id = p_lesson;
  if v_seq is null then return false; end if;
  if v_seq = 1 then return true; end if;
  select lesson_id into v_prev from public.lesson_sequence(v_course) where seq = v_seq - 1;
  return exists (select 1 from public.lesson_progress where user_id = p_user and lesson_id = v_prev);
end $$;

-- Grades one exercise on the server. Returns true when correct.
create or replace function public.grade_exercise(p_exercise uuid, p_answer jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_lesson uuid;
  v_key jsonb;
begin
  select e.lesson_id, k.answer into v_lesson, v_key
  from public.exercises e join public.exercise_keys k on k.exercise_id = e.id
  where e.id = p_exercise;
  if v_lesson is null then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if auth.uid() is null or not public.is_lesson_unlocked(auth.uid(), v_lesson) then
    raise exception 'LOCKED' using errcode = '42501';
  end if;
  return p_answer = v_key;
end $$;

-- Scores a quiz on the server, records the attempt and returns the result.
create or replace function public.submit_quiz(p_quiz uuid, p_answers int[])
returns json language plpgsql security definer set search_path = public as $$
declare
  v_lesson uuid;
  v_pass int;
  v_total int;
  v_correct int := 0;
  v_pct int;
  v_passed boolean;
  r record;
begin
  select q.lesson_id, q.pass_mark_pct into v_lesson, v_pass from public.quizzes q where q.id = p_quiz;
  if v_lesson is null then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if auth.uid() is null or not public.is_lesson_unlocked(auth.uid(), v_lesson) then
    raise exception 'LOCKED' using errcode = '42501';
  end if;
  select count(*) into v_total from public.quiz_questions where quiz_id = p_quiz;
  if v_total = 0 then raise exception 'EMPTY_QUIZ' using errcode = 'P0001'; end if;
  for r in
    select qq.sort_order, k.correct_index
    from public.quiz_questions qq join public.quiz_answer_keys k on k.question_id = qq.id
    where qq.quiz_id = p_quiz order by qq.sort_order
  loop
    if coalesce(p_answers[r.sort_order + 1], -1) = r.correct_index then
      v_correct := v_correct + 1;
    end if;
  end loop;
  v_pct := floor(v_correct * 100.0 / v_total);
  v_passed := v_pct >= v_pass;
  insert into public.quiz_attempts (user_id, quiz_id, score_pct, passed)
  values (auth.uid(), p_quiz, v_pct, v_passed);
  return json_build_object('score_pct', v_pct, 'passed', v_passed, 'correct', v_correct, 'total', v_total);
end $$;

-- Marks a lesson complete. Requires the lesson to be unlocked and, when a quiz exists, a passed attempt.
create or replace function public.complete_lesson(p_lesson uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_quiz uuid;
begin
  if auth.uid() is null or not public.is_lesson_unlocked(auth.uid(), p_lesson) then
    raise exception 'LOCKED' using errcode = '42501';
  end if;
  select id into v_quiz from public.quizzes where lesson_id = p_lesson;
  if v_quiz is not null and not exists (
    select 1 from public.quiz_attempts where user_id = auth.uid() and quiz_id = v_quiz and passed
  ) then
    raise exception 'QUIZ_NOT_PASSED' using errcode = '42501';
  end if;
  insert into public.lesson_progress (user_id, lesson_id) values (auth.uid(), p_lesson)
  on conflict do nothing;
  return json_build_object('ok', true);
end $$;

-- Issues a certificate once every published lesson in the course is complete.
create or replace function public.issue_certificate(p_course uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_total int;
  v_done int;
  v_code text;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  select count(*) into v_total from public.lesson_sequence(p_course);
  select count(*) into v_done from public.lesson_sequence(p_course) s
    join public.lesson_progress lp on lp.lesson_id = s.lesson_id and lp.user_id = auth.uid();
  if v_total = 0 or v_done < v_total then
    raise exception 'COURSE_NOT_COMPLETE' using errcode = 'P0001';
  end if;
  select code into v_code from public.certificates where user_id = auth.uid() and course_id = p_course;
  if v_code is null then
    v_code := 'TE-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10));
    insert into public.certificates (user_id, course_id, code) values (auth.uid(), p_course, v_code);
  end if;
  return json_build_object('code', v_code);
end $$;

revoke all on function public.grade_exercise(uuid, jsonb) from public;
revoke all on function public.submit_quiz(uuid, int[]) from public;
revoke all on function public.complete_lesson(uuid) from public;
revoke all on function public.issue_certificate(uuid) from public;
grant execute on function public.grade_exercise(uuid, jsonb) to authenticated;
grant execute on function public.submit_quiz(uuid, int[]) to authenticated;
grant execute on function public.complete_lesson(uuid) to authenticated;
grant execute on function public.issue_certificate(uuid) to authenticated;
grant execute on function public.lesson_sequence(uuid) to anon, authenticated;
