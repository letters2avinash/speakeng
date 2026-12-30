-- Option chosen: Zoom is added to the existing webinars. Remove the unused live_* tables from 0015/0016.
drop table if exists public.live_recordings, public.live_session_files, public.live_bookings, public.live_session_zoom, public.live_sessions cascade;
drop function if exists public.live_booking_capacity();

-- Zoom links live in a table only staff can read. Learners get the join link from the server, after approval.
create table if not exists public.webinar_zoom (
  webinar_id uuid primary key references public.webinars(id) on delete cascade,
  meeting_id text not null,
  join_url text not null,
  start_url text not null             -- host only
);
alter table public.webinar_zoom enable row level security;
drop policy if exists webinar_zoom_staff on public.webinar_zoom;
create policy webinar_zoom_staff on public.webinar_zoom for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Registrations need approval. Existing registrations stay approved, so current learners keep their place.
alter table public.webinar_registrations add column if not exists approved boolean not null default false;
update public.webinar_registrations set approved = true where approved = false;

-- Learners cannot approve themselves: approved is forced to false unless the writer is staff.
create or replace function public.webinar_reg_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then
    new.approved := false;
    if tg_op = 'UPDATE' then new.approved := old.approved; end if;
  end if;
  return new;
end $$;
drop trigger if exists webinar_reg_guard on public.webinar_registrations;
create trigger webinar_reg_guard before insert or update on public.webinar_registrations for each row execute function public.webinar_reg_guard();
