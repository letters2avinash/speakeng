-- Files for each webinar (presentations, Word, HTML, PDF). Only staff and approved learners can read them.
insert into storage.buckets (id, name, public, file_size_limit)
values ('webinar-files', 'webinar-files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

create table if not exists public.webinar_files (
  id uuid primary key default gen_random_uuid(),
  webinar_id uuid not null references public.webinars(id) on delete cascade,
  path text not null unique,
  name text not null,
  mime_type text not null,
  bytes bigint not null,
  uploaded_at timestamptz not null default now()
);
alter table public.webinar_files enable row level security;
drop policy if exists webinar_files_read on public.webinar_files;
create policy webinar_files_read on public.webinar_files for select to authenticated using (
  public.is_staff() or exists (select 1 from public.webinar_registrations r where r.webinar_id = webinar_files.webinar_id and r.user_id = auth.uid() and r.approved)
);
drop policy if exists webinar_files_staff on public.webinar_files;
create policy webinar_files_staff on public.webinar_files for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Recording files from Zoom, kept with the staff-only Zoom row. Learners get play links through the server only.
alter table public.webinar_zoom add column if not exists recordings jsonb not null default '[]'::jsonb;
alter table public.webinar_zoom add column if not exists recording_share_url text;
