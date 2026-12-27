-- 0006: onboarding for sign-ins that do not send an age (Google sign-in).
-- A missing age no longer blocks account creation. The learner is sent to /onboarding to declare their age.
-- An explicitly wrong age band is still refused.
set check_function_bodies = off;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_band text := nullif(new.raw_user_meta_data ->> 'age_band', '');
  v_minor boolean;
  v_vern text := nullif(new.raw_user_meta_data ->> 'preferred_vernacular', '');
begin
  -- No age sent (social sign-in): create nothing yet. Onboarding creates the profile.
  if v_band is null then
    return new;
  end if;
  if v_band not in ('13_17', '18_plus') then
    raise exception 'AGE_NOT_ELIGIBLE' using errcode = 'P0001';
  end if;
  v_minor := v_band = '13_17';
  insert into public.profiles (id, display_name, age_band, is_minor, consent_status, visibility, preferred_vernacular)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), 'Learner'), 60),
    v_band, v_minor,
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

-- Creates the learner's profile after a social sign-in, using the same rules as email sign-up.
create or replace function public.complete_onboarding(p_band text, p_guardian_email text, p_name text, p_vernacular text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_minor boolean;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = v_uid) then
    return json_build_object('ok', true, 'already', true);
  end if;
  if p_band not in ('13_17', '18_plus') then raise exception 'AGE_NOT_ELIGIBLE' using errcode = 'P0001'; end if;
  v_minor := p_band = '13_17';
  if v_minor and (p_guardian_email is null or position('@' in p_guardian_email) < 2) then
    raise exception 'GUARDIAN_EMAIL_REQUIRED' using errcode = 'P0001';
  end if;
  insert into public.profiles (id, display_name, age_band, is_minor, consent_status, visibility, preferred_vernacular)
  values (v_uid, left(coalesce(nullif(trim(p_name), ''), 'Learner'), 60), p_band, v_minor,
    case when v_minor then 'pending' else 'not_required' end,
    case when v_minor then 'private' else 'public' end,
    nullif(p_vernacular, ''));
  if v_minor then
    insert into public.guardian_consents (child_id, guardian_email, token_hash)
    values (v_uid, lower(p_guardian_email), 'pending');
  end if;
  return json_build_object('ok', true, 'minor', v_minor);
end $$;

revoke all on function public.complete_onboarding(text, text, text, text) from public;
grant execute on function public.complete_onboarding(text, text, text, text) to authenticated;
