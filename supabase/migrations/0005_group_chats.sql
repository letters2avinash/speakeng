-- 0005: group chats. Creating a group checks every pair. The same rules as DMs apply (D-011).

create or replace function public.create_group(p_title text, p_members uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_id uuid;
  v_all uuid[];
  a uuid;
  b uuid;
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  if p_title is null or char_length(trim(p_title)) = 0 or char_length(p_title) > 60 then
    raise exception 'BAD_TITLE' using errcode = 'P0001';
  end if;
  v_all := array(select distinct m from unnest(p_members) m where m <> v_me);
  if array_length(v_all, 1) is null or array_length(v_all, 1) > 11 then
    raise exception 'GROUP_SIZE' using errcode = 'P0001';
  end if;
  -- Every pair must be allowed to talk: the caller with each member, and member with member.
  foreach a in array array_cat(array[v_me], v_all) loop
    foreach b in array array_cat(array[v_me], v_all) loop
      if a <> b and not public.can_message(a, b) then
        raise exception 'MESSAGING_NOT_ALLOWED' using errcode = '42501';
      end if;
    end loop;
  end loop;
  insert into public.conversations (kind, title, created_by) values ('group', trim(p_title), v_me) returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id, role) values (v_id, v_me, 'owner');
  insert into public.conversation_members (conversation_id, user_id, role)
    select v_id, m, 'member' from unnest(v_all) m;
  return v_id;
end $$;

revoke all on function public.create_group(text, uuid[]) from public;
grant execute on function public.create_group(text, uuid[]) to authenticated;

-- Invoice numbers come from a sequence that is safe under concurrency. Service role only.
create or replace function public.nextval_invoice_seq()
returns bigint language sql security definer set search_path = public as $$
  select nextval('public.invoice_number_seq');
$$;
revoke all on function public.nextval_invoice_seq() from public;
grant execute on function public.nextval_invoice_seq() to service_role;
