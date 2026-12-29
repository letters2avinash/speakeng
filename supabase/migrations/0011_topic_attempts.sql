-- Scores on each question: every adult learner's scored answer shows anonymously, automatically.
-- Under-18 learners are never included for other people. Audio is returned only for the learner's own
-- attempts or attempts they chose to share. Blocks are respected both ways.
create or replace function public.topic_attempts(p_question uuid)
returns table (
  attempt_id uuid,
  is_mine boolean,
  created_at timestamptz,
  overall int,
  clarity int,
  fluency int,
  grammar int,
  audio_path text,
  shared boolean
)
language sql stable security definer set search_path = public as $$
  select a.id,
         a.user_id = auth.uid(),
         a.created_at,
         s.overall, s.clarity, s.fluency, s.grammar,
         case when a.user_id = auth.uid() or a.is_shared then a.audio_path end,
         a.is_shared
  from public.speaking_attempts a
  join public.speaking_scores s on s.attempt_id = a.id
  join public.profiles p on p.id = a.user_id
  where auth.uid() is not null
    and a.question_id = p_question
    and a.status = 'scored'
    and s.is_mock = false
    and p.deleted_at is null
    and (
      a.user_id = auth.uid()
      or (not p.is_minor and not public.is_blocked(a.user_id, auth.uid()) and not public.is_blocked(auth.uid(), a.user_id))
    )
  order by a.created_at desc
  limit 50;
$$;

grant execute on function public.topic_attempts(uuid) to authenticated;
