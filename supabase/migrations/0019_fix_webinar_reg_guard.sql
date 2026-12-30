-- The guard must only stop signed-in learners. Server code (no signed-in user) can approve.
create or replace function public.webinar_reg_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_staff() then
    new.approved := false;
    if tg_op = 'UPDATE' then new.approved := old.approved; end if;
  end if;
  return new;
end $$;
