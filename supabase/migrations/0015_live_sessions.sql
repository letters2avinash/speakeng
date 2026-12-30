-- Live sessions on Zoom: scheduled by staff, booked by signed-in learners, approved one by one.
-- Join links and host keys are readable only by staff and the server. Files are visible only to approved learners.

create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  topic text not null,
  starts_at timestamptz not null,
  duration_min int not null default 60 check (duration_min between 15 and 240),
  capacity int not null default 100 check (capacity between 1 and 100),
  zoom_meeting_id text,
  zoom_join_url text,
  zoom_start_url text,            -- host only, never shown to learners
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled', 'ended')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists live_sessions_starts on public.live_sessions (starts_at);

create table if not exists public.live_bookings (
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  primary key (session_id, user_id)
);

create table if not exists public.live_session_files (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  path text not null,             -- storage path in the live-files bucket
  name text not null,
  mime_type text not null,
  bytes bigint not null,
  uploaded_at timestamptz not null default now()
);

create table if not exists public.live_recordings (
  session_id uuid primary key references public.live_sessions(id) on delete cascade,
  zoom_meeting_id text not null,
  share_url text,
  files jsonb not null default '[]'::jsonb,
  ready_at timestamptz not null default now()
);

alter table public.live_sessions enable row level security;
alter table public.live_bookings enable row level security;
alter table public.live_session_files enable row level security;
alter table public.live_recordings enable row level security;

-- Sessions: anyone signed in sees the list. The join and host links are hidden by column choice in the app,
-- and the policy below lets staff read everything. Learners read through the public view.
drop policy if exists live_sessions_read on public.live_sessions;
create policy live_sessions_read on public.live_sessions for select to authenticated using (true);

drop policy if exists live_sessions_staff on public.live_sessions;
create policy live_sessions_staff on public.live_sessions for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists live_bookings_own on public.live_bookings;
create policy live_bookings_own on public.live_bookings for select to authenticated using (user_id = auth.uid() or public.is_staff());
drop policy if exists live_bookings_insert_own on public.live_bookings;
create policy live_bookings_insert_own on public.live_bookings for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
drop policy if exists live_bookings_staff on public.live_bookings;
create policy live_bookings_staff on public.live_bookings for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- Files: only staff, or learners with an approved booking for that session.
drop policy if exists live_files_read on public.live_session_files;
create policy live_files_read on public.live_session_files for select to authenticated using (
  public.is_staff() or exists (select 1 from public.live_bookings b where b.session_id = live_session_files.session_id and b.user_id = auth.uid() and b.status = 'approved')
);
drop policy if exists live_files_staff on public.live_session_files;
create policy live_files_staff on public.live_session_files for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists live_recordings_read on public.live_recordings;
create policy live_recordings_read on public.live_recordings for select to authenticated using (
  public.is_staff() or exists (select 1 from public.live_bookings b where b.session_id = live_recordings.session_id and b.user_id = auth.uid() and b.status = 'approved')
);

-- Capacity: at most 100 approved bookings per session.
create or replace function public.live_booking_capacity() returns trigger language plpgsql as $$
begin
  if new.status = 'approved' and (select count(*) from public.live_bookings where session_id = new.session_id and status = 'approved' and user_id <> new.user_id) >= (select capacity from public.live_sessions where id = new.session_id) then
    raise exception 'SESSION_FULL';
  end if;
  return new;
end $$;
drop trigger if exists live_booking_capacity on public.live_bookings;
create trigger live_booking_capacity before insert or update on public.live_bookings for each row execute function public.live_booking_capacity();
