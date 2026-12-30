-- Zoom links move to a table that only staff can read. Learners get the join link through the server,
-- and only after their booking is approved.
create table if not exists public.live_session_zoom (
  session_id uuid primary key references public.live_sessions(id) on delete cascade,
  meeting_id text not null,
  join_url text not null,
  start_url text not null            -- host only
);
alter table public.live_session_zoom enable row level security;
drop policy if exists live_session_zoom_staff on public.live_session_zoom;
create policy live_session_zoom_staff on public.live_session_zoom for all to authenticated using (public.is_staff()) with check (public.is_staff());

alter table public.live_sessions drop column if exists zoom_meeting_id;
alter table public.live_sessions drop column if exists zoom_join_url;
alter table public.live_sessions drop column if exists zoom_start_url;
