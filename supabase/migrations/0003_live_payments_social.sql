set check_function_bodies = off;
-- 0003: live sessions, plans and payments, social feed, messaging, moderation.

-- ---------------------------------------------------------------------------
-- Live: webinars (English, one communication skill each) and bookable sessions
-- ---------------------------------------------------------------------------
create table public.webinars (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  communication_skill text not null,
  presenter_id uuid not null references public.team_members(profile_id) on delete restrict,
  starts_at timestamptz not null,
  duration_minutes int not null check (duration_minutes between 15 and 240),
  meet_url text,                -- Google Meet link, shown only to registered learners
  recording_url text,
  capacity int check (capacity is null or capacity > 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.webinar_registrations (
  webinar_id uuid not null references public.webinars(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  reminder_sent_at timestamptz,
  primary key (webinar_id, user_id)
);

create table public.session_slots (
  id uuid primary key default gen_random_uuid(),
  team_member_id uuid not null references public.team_members(profile_id) on delete cascade,
  kind text not null check (kind in ('group', 'personal')),
  skill text not null,
  starts_at timestamptz not null,
  duration_minutes int not null check (duration_minutes between 30 and 120),
  capacity int not null,
  meet_url text,
  status text not null default 'open' check (status in ('open', 'cancelled', 'completed')),
  created_at timestamptz not null default now(),
  -- Group sessions hold up to 12 learners. Personalised sessions hold up to 3.
  check ((kind = 'group' and capacity = 12) or (kind = 'personal' and capacity = 3))
);
create index session_slots_start_idx on public.session_slots(starts_at) where status = 'open';

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.session_slots(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  seat_type text not null check (seat_type in ('group', 'personal_shared', 'personal_solo')),
  order_id uuid,                 -- set once paid; bookings are created by the server after payment
  status text not null default 'booked' check (status in ('booked', 'cancelled', 'attended')),
  created_at timestamptz not null default now()
);
create unique index bookings_one_active on public.bookings(slot_id, user_id) where status = 'booked';

-- Seat rules. Group: seat_type must be 'group', up to 12 booked seats. Personal: shared or solo.
-- A solo booking takes the whole personalised slot, so it must be the only booking there.
create or replace function public.check_booking()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_kind text;
  v_capacity int;
  v_status text;
  v_taken int;
  v_solo_exists boolean;
begin
  if new.status <> 'booked' then return new; end if;
  select kind, capacity, status into v_kind, v_capacity, v_status from public.session_slots where id = new.slot_id for update;
  if v_status <> 'open' then raise exception 'SLOT_CLOSED' using errcode = 'P0001'; end if;
  if v_kind = 'group' and new.seat_type <> 'group' then raise exception 'SEAT_TYPE_MISMATCH' using errcode = 'P0001'; end if;
  if v_kind = 'personal' and new.seat_type not in ('personal_shared', 'personal_solo') then
    raise exception 'SEAT_TYPE_MISMATCH' using errcode = 'P0001';
  end if;
  select count(*) into v_taken from public.bookings where slot_id = new.slot_id and status = 'booked';
  select exists (select 1 from public.bookings where slot_id = new.slot_id and status = 'booked' and seat_type = 'personal_solo')
    into v_solo_exists;
  if v_solo_exists then raise exception 'SLOT_TAKEN_SOLO' using errcode = 'P0001'; end if;
  if new.seat_type = 'personal_solo' and v_taken > 0 then raise exception 'SLOT_NOT_EMPTY' using errcode = 'P0001'; end if;
  if v_taken >= v_capacity then raise exception 'SLOT_FULL' using errcode = 'P0001'; end if;
  return new;
end $$;

create trigger bookings_check before insert on public.bookings
for each row execute function public.check_booking();

-- ---------------------------------------------------------------------------
-- Plans, prices, coupons, orders, payments, subscriptions, invoices
-- Prices are data: admins change them in the database. See DECISIONS.md D-030.
-- ---------------------------------------------------------------------------
create table public.plans (
  id text primary key check (id ~ '^[a-z0-9_]+$'),
  name text not null,
  description text not null default '',
  amount_paise int not null check (amount_paise >= 0),        -- GST-inclusive price in paise
  billing_interval text not null check (billing_interval in ('month', 'one_time')),
  duration_days int not null check (duration_days > 0),
  access_tier text not null check (access_tier in ('plus', 'programme')),
  features jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  sort_order int not null default 0
);

create table public.session_prices (
  id text primary key check (id ~ '^[a-z0-9_]+$'),
  kind text not null check (kind in ('group', 'personal')),
  seat_type text not null check (seat_type in ('group', 'personal_shared', 'personal_solo')),
  amount_paise int not null check (amount_paise >= 0),         -- GST-inclusive, per learner
  is_active boolean not null default true,
  label text not null
);

create table public.coupons (
  code text primary key check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,32}$'),
  percent_off int check (percent_off between 1 and 100),
  amount_off_paise int check (amount_off_paise > 0),
  max_redemptions int check (max_redemptions is null or max_redemptions > 0),
  redeemed_count int not null default 0 check (redeemed_count >= 0),
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  applies_to text[],            -- plan or session price ids; null means all
  is_active boolean not null default true,
  check ((percent_off is null) <> (amount_off_paise is null))
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  kind text not null check (kind in ('plan', 'session')),
  item_id text not null,
  quantity int not null default 1 check (quantity between 1 and 3),
  subtotal_paise int not null check (subtotal_paise >= 0),
  discount_paise int not null default 0 check (discount_paise >= 0),
  total_paise int not null check (total_paise >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  coupon_code text references public.coupons(code),
  cashfree_order_id text unique,
  cashfree_session_id text,
  status text not null default 'created' check (status in ('created', 'paid', 'failed', 'expired', 'refunded')),
  billing_state_code text check (billing_state_code ~ '^[0-9]{2}$'),
  slot_id uuid references public.session_slots(id),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now(),
  check (total_paise = subtotal_paise - discount_paise)
);
create index orders_user_idx on public.orders(user_id, created_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  cashfree_payment_id text unique,
  amount_paise int not null check (amount_paise >= 0),
  status text not null,
  method text,
  raw jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Webhook events are stored first, then processed. The unique key makes replays harmless.
create table public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  event_key text unique not null,
  event_type text not null,
  signature_ok boolean not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id text not null references public.plans(id),
  order_id uuid references public.orders(id),
  status text not null default 'active' check (status in ('active', 'past_due', 'cancelled', 'expired')),
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  created_at timestamptz not null default now(),
  check (current_period_end > current_period_start)
);
create index subscriptions_user_idx on public.subscriptions(user_id, current_period_end desc);

create sequence if not exists public.invoice_number_seq start 1;

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  invoice_number text unique not null,
  issued_at timestamptz not null default now(),
  customer_name text not null,
  customer_gstin text check (customer_gstin is null or customer_gstin ~ '^[0-9A-Z]{15}$'),
  supplier_state_code text not null check (supplier_state_code ~ '^[0-9]{2}$'),
  place_of_supply_state_code text not null check (place_of_supply_state_code ~ '^[0-9]{2}$'),
  sac_code text not null,
  gst_rate_percent int not null,
  taxable_paise int not null check (taxable_paise >= 0),
  cgst_paise int not null default 0 check (cgst_paise >= 0),
  sgst_paise int not null default 0 check (sgst_paise >= 0),
  igst_paise int not null default 0 check (igst_paise >= 0),
  total_paise int not null check (total_paise >= 0)
);

-- ---------------------------------------------------------------------------
-- Social: posts, likes, comments, shares, score cards
-- ---------------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 1000),
  media_path text,
  media_kind text check (media_kind in ('image', 'audio')),
  visibility text not null default 'public' check (visibility in ('public', 'friends')),
  score_card_id uuid,
  hidden boolean not null default false,
  hidden_reason text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  check (char_length(body) > 0 or media_path is not null),
  check ((media_path is null) = (media_kind is null))
);
create index posts_feed_idx on public.posts(created_at desc) where deleted_at is null and not hidden;

create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,   -- replies
  body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false,
  hidden_reason text,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments(post_id, created_at);

create table public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (comment_id, user_id)
);

create table public.score_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  attempt_id uuid not null unique references public.speaking_attempts(id) on delete cascade,
  image_path text not null,
  created_at timestamptz not null default now()
);

create table public.post_shares (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel text not null check (channel in ('feed', 'friends', 'whatsapp', 'facebook', 'linkedin', 'instagram', 'x', 'native', 'link')),
  created_at timestamptz not null default now()
);

-- Social writes are checked by one rule set: age, consent, blocks, content filter and rate limits.
create or replace function public.can_post(p_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_uid and p.deleted_at is null
      and (not p.is_minor or p.consent_status = 'verified')
  );
$$;

-- Minors: posts go to friends only. Enforced here so the client cannot bypass it.
create or replace function public.enforce_post_rules()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.can_post(new.author_id) then raise exception 'POSTING_NOT_ALLOWED' using errcode = '42501'; end if;
  if public.is_minor(new.author_id) then new.visibility := 'friends'; end if;
  return new;
end $$;

create trigger posts_rules before insert on public.posts
for each row execute function public.enforce_post_rules();

-- Rate limits and automatic content filtering. Terms live in blocked_terms (admin-managed).
create table public.blocked_terms (
  term text primary key check (term = lower(term) and char_length(term) >= 2),
  category text not null check (category in ('abuse', 'adult', 'self_harm', 'scam')),
  action text not null default 'hide' check (action in ('hide', 'reject'))
);

create or replace function public.contains_blocked_term(p_text text)
returns table (term text, category text, action text)
language sql stable security definer set search_path = public as $$
  select t.term, t.category, t.action from public.blocked_terms t
  where lower(p_text) like '%' || t.term || '%'
  order by t.action = 'reject' desc, t.term
  limit 1;
$$;

-- Membership check used by RLS. Security definer avoids self-referencing policies (infinite recursion).
create or replace function public.is_conversation_member(p_conv uuid, p_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members m where m.conversation_id = p_conv and m.user_id = p_uid);
$$;

-- Only staff may change moderation fields. Users can edit their own content, nothing else.
create or replace function public.protect_moderation_fields()
returns trigger language plpgsql  as $$
begin
  if not public.is_staff(auth.uid()) and current_user not in ('postgres', 'service_role') then
    new.hidden := old.hidden;
    if to_jsonb(new) ? 'hidden_reason' then
      new.hidden_reason := old.hidden_reason;
    end if;
  end if;
  return new;
end $$;

create trigger posts_protect_moderation before update on public.posts
for each row execute function public.protect_moderation_fields();
create trigger comments_protect_moderation before update on public.comments
for each row execute function public.protect_moderation_fields();

create table public.rate_limit_events (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  bucket text not null,
  created_at timestamptz not null default now()
);
create index rate_limit_idx on public.rate_limit_events(user_id, bucket, created_at);

-- Generic guard: TG_ARGV = bucket, max events, window in minutes. Logs the event and rejects over-limit writes.
create or replace function public.guard_rate(p_bucket text, p_max int, p_window_minutes int)
returns void language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  if auth.uid() is null then return; end if;
  select count(*) into v_count from public.rate_limit_events
    where user_id = auth.uid() and bucket = p_bucket and created_at > now() - make_interval(mins => p_window_minutes);
  if v_count >= p_max then raise exception 'RATE_LIMITED' using errcode = 'P0001'; end if;
  insert into public.rate_limit_events (user_id, bucket) values (auth.uid(), p_bucket);
end $$;

create or replace function public.guard_posts()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_hit record;
begin
  perform public.guard_rate('posts', 10, 60);
  select * into v_hit from public.contains_blocked_term(coalesce(new.body, ''));
  if v_hit.term is not null then
    if v_hit.action = 'reject' then raise exception 'CONTENT_BLOCKED' using errcode = 'P0001'; end if;
    new.hidden := true;
    new.hidden_reason := 'auto:' || v_hit.category;
    insert into public.reports (reporter_id, target_type, target_id, reason, details)
    values (null, 'post', new.id, 'other', 'Auto-hidden by content filter (' || v_hit.category || ')');
  end if;
  return new;
end $$;

create trigger posts_guard before insert on public.posts
for each row execute function public.guard_posts();

create or replace function public.guard_comments()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_hit record;
begin
  perform public.guard_rate('comments', 60, 60);
  select * into v_hit from public.contains_blocked_term(new.body);
  if v_hit.term is not null then
    if v_hit.action = 'reject' then raise exception 'CONTENT_BLOCKED' using errcode = 'P0001'; end if;
    new.hidden := true;
    new.hidden_reason := 'auto:' || v_hit.category;
    insert into public.reports (reporter_id, target_type, target_id, reason, details)
    values (null, 'comment', new.id, 'other', 'Auto-hidden by content filter (' || v_hit.category || ')');
  end if;
  return new;
end $$;

create trigger comments_guard before insert on public.comments
for each row execute function public.guard_comments();

-- ---------------------------------------------------------------------------
-- Messaging: DMs and group chats. Minors message friends only.
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('dm', 'group')),
  title text check (title is null or char_length(title) <= 60),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 1000),
  media_path text,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (char_length(body) > 0 or media_path is not null)
);
create index messages_conv_idx on public.messages(conversation_id, created_at desc);
create trigger messages_protect_moderation before update on public.messages
for each row execute function public.protect_moderation_fields();

-- Pair rule: if either side is a minor, they must be friends. Blocks stop messages in both directions.
create or replace function public.can_message(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_a <> p_b
    and not public.is_blocked(p_a, p_b)
    and (
      (not public.is_minor(p_a) and not public.is_minor(p_b))
      or public.is_friend(p_a, p_b)
    );
$$;

create or replace function public.check_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_hit record;
  v_other uuid;
begin
  if not exists (select 1 from public.conversation_members m where m.conversation_id = new.conversation_id and m.user_id = new.sender_id) then
    raise exception 'NOT_A_MEMBER' using errcode = '42501';
  end if;
  if not public.is_minor(new.sender_id) or (select consent_status from public.profiles where id = new.sender_id) = 'verified' then
    null;
  else
    raise exception 'MESSAGING_NOT_ALLOWED' using errcode = '42501';
  end if;
  for v_other in select user_id from public.conversation_members where conversation_id = new.conversation_id and user_id <> new.sender_id loop
    if not public.can_message(new.sender_id, v_other) then
      raise exception 'MESSAGING_NOT_ALLOWED' using errcode = '42501';
    end if;
  end loop;
  perform public.guard_rate('messages', 120, 60);
  select * into v_hit from public.contains_blocked_term(new.body);
  if v_hit.term is not null then
    if v_hit.action = 'reject' or v_hit.category in ('adult', 'self_harm', 'scam') then
      raise exception 'CONTENT_BLOCKED' using errcode = 'P0001';
    end if;
    new.hidden := true;
  end if;
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end $$;

create trigger messages_check before insert on public.messages
for each row execute function public.check_message();

-- Creates or returns the DM between the caller and another learner.
create or replace function public.open_dm(p_other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_id uuid;
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  if not public.can_message(v_me, p_other) then raise exception 'MESSAGING_NOT_ALLOWED' using errcode = '42501'; end if;
  select c.id into v_id from public.conversations c
  where c.kind = 'dm'
    and exists (select 1 from public.conversation_members m where m.conversation_id = c.id and m.user_id = v_me)
    and exists (select 1 from public.conversation_members m where m.conversation_id = c.id and m.user_id = p_other)
  limit 1;
  if v_id is null then
    insert into public.conversations (kind, created_by) values ('dm', v_me) returning id into v_id;
    insert into public.conversation_members (conversation_id, user_id, role) values (v_id, v_me, 'owner'), (v_id, p_other, 'member');
  end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Notifications, push subscriptions, reports, moderation, audit, assistant history
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  actor_id uuid references public.profiles(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text unique not null,
  p256dh text not null,
  auth_key text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,   -- null = automatic filter
  target_type text not null check (target_type in ('post', 'comment', 'profile', 'message')),
  target_id uuid not null,
  reason text not null check (reason in ('harassment', 'sexual_content', 'spam', 'hate', 'self_harm', 'scam', 'privacy', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  handled_by uuid references public.profiles(id),
  handled_at timestamptz
);
create index reports_open_idx on public.reports(created_at) where status = 'open';

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles(id),
  target_type text not null check (target_type in ('post', 'comment', 'profile', 'message', 'user')),
  target_id uuid not null,
  action text not null check (action in ('hide', 'restore', 'delete', 'warn', 'suspend')),
  note text not null default '',
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 4000),
  created_at timestamptz not null default now()
);
create index assistant_user_idx on public.assistant_messages(user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS for everything in 0003
-- ---------------------------------------------------------------------------
alter table public.webinars enable row level security;
alter table public.webinar_registrations enable row level security;
alter table public.session_slots enable row level security;
alter table public.bookings enable row level security;
alter table public.plans enable row level security;
alter table public.session_prices enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.subscriptions enable row level security;
alter table public.invoices enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.comment_likes enable row level security;
alter table public.score_cards enable row level security;
alter table public.post_shares enable row level security;
alter table public.blocked_terms enable row level security;
alter table public.rate_limit_events enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.audit_log enable row level security;
alter table public.assistant_messages enable row level security;

-- Webinars: published ones are listed. Meet links are hidden from the table and shown via webinar_access().
create policy webinars_read on public.webinars for select to anon, authenticated using (is_published or public.is_team());
create policy webinars_admin on public.webinars for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy webinar_reg_own on public.webinar_registrations for select to authenticated using (user_id = auth.uid() or public.is_staff());
-- Minors register only after guardian consent is verified (D-011).
create policy webinar_reg_insert on public.webinar_registrations for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.webinars w where w.id = webinar_id and w.is_published)
    and (not public.is_minor(auth.uid()) or exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.consent_status = 'verified'))
  );
create policy webinar_reg_delete on public.webinar_registrations for delete to authenticated using (user_id = auth.uid());

-- Slots: anyone can see open slots. Team members publish their own. Bookings are created server-side.
create policy slots_read on public.session_slots for select to anon, authenticated using (status <> 'cancelled' or public.is_staff());
create policy slots_team_own on public.session_slots for all to authenticated
  using (team_member_id = auth.uid() and public.is_team()) with check (team_member_id = auth.uid() and public.is_team());
create policy slots_admin on public.session_slots for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy bookings_own_read on public.bookings for select to authenticated using (user_id = auth.uid() or public.is_staff()
  or exists (select 1 from public.session_slots s where s.id = slot_id and s.team_member_id = auth.uid()));

-- Prices and plans: readable by all. Changed by admins.
create policy plans_read on public.plans for select to anon, authenticated using (is_active or public.is_admin());
create policy plans_admin on public.plans for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy session_prices_read on public.session_prices for select to anon, authenticated using (is_active or public.is_admin());
create policy session_prices_admin on public.session_prices for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Coupons: no direct reads by learners (codes could be enumerated). Validation runs server-side.
create policy coupons_admin on public.coupons for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Orders, payments, invoices and webhook events: own reads only. All writes are server-side (service role).
create policy orders_own_read on public.orders for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy payments_own_read on public.payments for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin()))
);
create policy webhook_events_admin on public.payment_webhook_events for select to authenticated using (public.is_admin());
create policy subscriptions_own_read on public.subscriptions for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy invoices_own_read on public.invoices for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin()))
);

-- Posts: visible when not hidden or deleted; public posts for everyone not blocked; friend posts for friends only.
create policy posts_read on public.posts for select to authenticated using (
  author_id = auth.uid()
  or (
    not hidden and deleted_at is null and not public.is_blocked(auth.uid(), author_id) and (
      (visibility = 'public' and exists (select 1 from public.profiles p where p.id = author_id and p.visibility = 'public'))
      or public.is_friend(auth.uid(), author_id)
    )
  )
  or public.is_staff()
);
create policy posts_insert on public.posts for insert to authenticated with check (author_id = auth.uid());
create policy posts_update_own on public.posts for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy posts_staff on public.posts for update to authenticated using (public.is_staff()) with check (public.is_staff());

create policy post_likes_read on public.post_likes for select to authenticated using (exists (select 1 from public.posts p where p.id = post_id));
create policy post_likes_own on public.post_likes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy comments_read on public.comments for select to authenticated using (
  (not hidden and deleted_at is null and exists (select 1 from public.posts p where p.id = post_id))
  or author_id = auth.uid() or public.is_staff()
);
create policy comments_insert on public.comments for insert to authenticated with check (
  author_id = auth.uid() and exists (select 1 from public.posts p where p.id = post_id)
);
create policy comments_own_update on public.comments for update to authenticated
  using (author_id = auth.uid() or public.is_staff()) with check (author_id = auth.uid() or public.is_staff());

create policy comment_likes_read on public.comment_likes for select to authenticated using (true);
create policy comment_likes_own on public.comment_likes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy score_cards_own on public.score_cards for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy post_shares_own on public.post_shares for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Blocked terms: staff can read; admins manage.
create policy blocked_terms_staff on public.blocked_terms for select to authenticated using (public.is_staff());
create policy blocked_terms_admin on public.blocked_terms for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy rate_limit_none on public.rate_limit_events for select to authenticated using (false);

-- Conversations: members only. Membership rows are visible to members.
create policy conversations_members on public.conversations for select to authenticated using (
  public.is_conversation_member(id, auth.uid()) or public.is_staff()
);
create policy members_visible on public.conversation_members for select to authenticated using (
  public.is_conversation_member(conversation_id, auth.uid()) or public.is_staff()
);
create policy members_leave on public.conversation_members for delete to authenticated using (user_id = auth.uid());

create policy messages_members_read on public.messages for select to authenticated using (
  (deleted_at is null and not hidden and public.is_conversation_member(conversation_id, auth.uid()))
  or sender_id = auth.uid() or public.is_staff()
);
create policy messages_send on public.messages for insert to authenticated with check (sender_id = auth.uid());
create policy messages_delete_own on public.messages for update to authenticated
  using (sender_id = auth.uid()) with check (sender_id = auth.uid());
create policy messages_staff_update on public.messages for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy notifications_own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy push_own on public.push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Reports: anyone signed in can report. Reporters see their own reports. Staff see and act on all.
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy reports_read on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_staff());
create policy reports_staff_update on public.reports for update to authenticated using (public.is_staff()) with check (public.is_staff());

create policy moderation_staff_read on public.moderation_actions for select to authenticated using (public.is_staff());
create policy moderation_staff_write on public.moderation_actions for insert to authenticated with check (public.is_staff() and actor_id = auth.uid());

create policy audit_admin_read on public.audit_log for select to authenticated using (public.is_admin());

create policy assistant_own on public.assistant_messages for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Functions for the social and messaging surface
-- ---------------------------------------------------------------------------
create or replace function public.report_content(p_type text, p_id uuid, p_reason text, p_details text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  perform public.guard_rate('reports', 20, 60);
  insert into public.reports (reporter_id, target_type, target_id, reason, details)
  values (auth.uid(), p_type, p_id, p_reason, left(coalesce(p_details, ''), 500))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.block_user(p_other uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), p_other) on conflict do nothing;
  delete from public.friendships where user_low = least(auth.uid(), p_other) and user_high = greatest(auth.uid(), p_other);
  delete from public.follows where (follower_id = auth.uid() and followee_id = p_other) or (follower_id = p_other and followee_id = auth.uid());
end $$;

create or replace function public.send_friend_request(p_to uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED' using errcode = '42501'; end if;
  if public.is_blocked(auth.uid(), p_to) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if public.is_friend(auth.uid(), p_to) then raise exception 'ALREADY_FRIENDS' using errcode = 'P0001'; end if;
  perform public.guard_rate('friend_requests', 30, 1440);
  insert into public.friend_requests (requester_id, addressee_id) values (auth.uid(), p_to) returning id into v_id;
  insert into public.notifications (user_id, kind, actor_id, payload) values (p_to, 'friend_request', auth.uid(), '{}'::jsonb);
  return v_id;
end $$;

revoke all on function public.open_dm(uuid) from public;
revoke all on function public.report_content(text, uuid, text, text) from public;
revoke all on function public.block_user(uuid) from public;
revoke all on function public.send_friend_request(uuid) from public;
grant execute on function public.open_dm(uuid) to authenticated;
grant execute on function public.report_content(text, uuid, text, text) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.accept_friend_request(uuid) to authenticated;
