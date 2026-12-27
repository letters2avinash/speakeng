-- 0004: private storage buckets with owner-scoped policies, realtime, and admin analytics.

-- Speaking audio: private. Max 4 MB per recording. Learners read their own; scoring uses the service role.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('speaking-audio', 'speaking-audio', false, 4194304,
        array['audio/wav', 'audio/webm', 'audio/ogg', 'audio/mp4'])
on conflict (id) do nothing;

-- Social media: private. Posts read media through short-lived signed URLs created by the server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('social-media', 'social-media', false, 3145728,
        array['image/jpeg', 'image/png', 'image/webp', 'audio/webm', 'audio/ogg', 'audio/mp4'])
on conflict (id) do nothing;

-- Lesson notes (PDF): private. Readable only once the lesson is unlocked for the learner.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesson-notes', 'lesson-notes', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

-- Paths are "<owner uuid>/<file>" for user media and "<lesson uuid>/<file>" for notes.
create policy speaking_audio_own_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'speaking-audio' and (storage.foldername(name))[1] = auth.uid()::text);
create policy speaking_audio_own_read on storage.objects for select to authenticated
  using (bucket_id = 'speaking-audio' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));

create policy social_media_own_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'social-media' and (storage.foldername(name))[1] = auth.uid()::text and public.can_post(auth.uid()));
create policy social_media_own_read on storage.objects for select to authenticated
  using (bucket_id = 'social-media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));
create policy social_media_own_delete on storage.objects for delete to authenticated
  using (bucket_id = 'social-media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy lesson_notes_unlocked_read on storage.objects for select to authenticated
  using (
    bucket_id = 'lesson-notes' and (
      public.is_staff()
      or (
        (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
        and public.is_lesson_unlocked(auth.uid(), ((storage.foldername(name))[1])::uuid)
      )
    )
  );
create policy lesson_notes_admin_write on storage.objects for all to authenticated
  using (bucket_id = 'lesson-notes' and public.is_admin()) with check (bucket_id = 'lesson-notes' and public.is_admin());

-- Realtime: messages and notifications stream to subscribed clients. RLS still applies to each event.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
    alter publication supabase_realtime add table public.notifications;
  end if;
exception when duplicate_object then null;
end $$;

-- Admin analytics: sign-ups, active learners, attempts and paid revenue for a window.
create or replace function public.admin_analytics(p_days int default 30)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
  v_result json;
begin
  if not public.is_admin(auth.uid()) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select json_build_object(
    'window_days', p_days,
    'signups', (select count(*) from public.profiles where created_at >= v_since),
    'signups_by_day', (
      select coalesce(json_agg(d order by d.day), '[]'::json) from (
        select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as n
        from public.profiles where created_at >= v_since group by 1
      ) d
    ),
    'active_learners_7d', (select count(distinct user_id) from public.daily_practice where practice_date >= (now() at time zone 'Asia/Kolkata')::date - 6),
    'attempts', (select count(*) from public.speaking_attempts where created_at >= v_since),
    'scored_attempts', (select count(*) from public.speaking_attempts where created_at >= v_since and status = 'scored'),
    'paid_orders', (select count(*) from public.orders where status = 'paid' and paid_at >= v_since),
    'revenue_paise', (select coalesce(sum(total_paise), 0) from public.orders where status = 'paid' and paid_at >= v_since),
    'open_reports', (select count(*) from public.reports where status = 'open'),
    'pending_guarantee_claims', (select count(*) from public.progress_guarantee_claims where status = 'pending'),
    'flagged_scores', (select count(*) from public.speaking_scores where review_status = 'flagged')
  ) into v_result;
  return v_result;
end $$;

revoke all on function public.admin_analytics(int) from public;
grant execute on function public.admin_analytics(int) to authenticated;
