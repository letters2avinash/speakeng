-- Public speaking history: opt-in only, never for minors, blocks respected.
-- A learner's attempt is visible to other signed-in users only when:
--   the learner turned on their speaking profile (speaking_public),
--   the learner is not a minor (is_minor = false), the profile is public and not deleted,
--   the learner chose to share that attempt (is_shared), the attempt is scored,
--   and neither side has blocked the other.

alter table public.profiles add column if not exists speaking_public boolean not null default false;
alter table public.speaking_attempts add column if not exists is_shared boolean not null default false;

create index if not exists speaking_attempts_shared_idx on public.speaking_attempts(question_id, created_at desc) where is_shared;

create or replace function public.speaking_profile_public(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user and p.speaking_public and not p.is_minor
      and p.visibility = 'public' and p.deleted_at is null
  );
$$;

create or replace function public.speaking_attempt_public(p_attempt uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from public.speaking_attempts a
    where a.id = p_attempt and a.is_shared and a.status = 'scored'
      and public.speaking_profile_public(a.user_id)
      and not public.is_blocked(a.user_id, auth.uid())
      and not public.is_blocked(auth.uid(), a.user_id)
  );
$$;

drop policy if exists speaking_attempts_public_read on public.speaking_attempts;
create policy speaking_attempts_public_read on public.speaking_attempts
  for select to authenticated using (public.speaking_attempt_public(id));

drop policy if exists speaking_scores_public_read on public.speaking_scores;
create policy speaking_scores_public_read on public.speaking_scores
  for select to authenticated using (public.speaking_attempt_public(attempt_id));

-- The learner switches their own speaking profile on or off.
create or replace function public.set_speaking_public(p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  if p_on and exists (select 1 from public.profiles where id = auth.uid() and is_minor) then
    raise exception 'NOT_ALLOWED_FOR_MINORS' using errcode = '42501';
  end if;
  update public.profiles set speaking_public = p_on where id = auth.uid();
end $$;

-- The learner shares or unshares one of their own attempts.
create or replace function public.set_attempt_shared(p_attempt uuid, p_shared boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  update public.speaking_attempts set is_shared = p_shared
  where id = p_attempt and user_id = auth.uid();
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
end $$;

-- Connect with another learner. Both profiles must be public. Sends a friend request and a
-- notification with a short report: the sender's best shared score per topic.
create or replace function public.connect_report(p_to uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_report jsonb;
  v_name text;
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  if v_me = p_to then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if not (public.speaking_profile_public(v_me) and public.speaking_profile_public(p_to)) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if public.is_blocked(v_me, p_to) or public.is_blocked(p_to, v_me) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  perform public.guard_rate('connect_report', 20, 1440);

  if not public.is_friend(v_me, p_to) then
    begin
      perform public.send_friend_request(p_to);
    exception when unique_violation then
      null; -- a request is already pending
    end;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('topic', t.name, 'best', r.best, 'attempts', r.n) order by t.sort_order), '[]'::jsonb)
    into v_report
  from (
    select a.task_type_id, max(s.overall) as best, count(*) as n
    from public.speaking_attempts a join public.speaking_scores s on s.attempt_id = a.id
    where a.user_id = v_me and a.is_shared and a.status = 'scored'
    group by a.task_type_id
  ) r
  join public.speaking_task_types t on t.id = r.task_type_id;

  select display_name into v_name from public.profiles where id = v_me;
  insert into public.notifications (user_id, kind, actor_id, payload)
  values (p_to, 'connect_report', v_me, jsonb_build_object('name', v_name, 'report', v_report));
end $$;

grant execute on function public.set_speaking_public(boolean) to authenticated;
grant execute on function public.set_attempt_shared(uuid, boolean) to authenticated;
grant execute on function public.connect_report(uuid) to authenticated;
