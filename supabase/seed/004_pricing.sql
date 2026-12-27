-- Pricing: stored as data so admins can change it. All amounts are GST-inclusive, in paise.
-- Reasoning: DECISIONS.md D-059. Confirm with the owner before launch.
insert into public.plans (id, name, description, amount_paise, billing_interval, duration_days, access_tier, features, is_active, sort_order) values
  ('plus_monthly', 'SpeakEng Plus', 'All courses, up to 20 speaking attempts a day (150 in 30 days), strict mode.', 19900, 'month', 30, 'plus',
   '["All courses","20 speaking attempts a day, up to 150 in 30 days","Strict mode for test-takers","Priority scoring queue"]'::jsonb, true, 1),
  ('programme_12w', '12-week programme', 'Twelve weeks of Plus with the progress guarantee and a review of your scores.', 149900, 'one_time', 84, 'programme',
   '["12 weeks of SpeakEng Plus","Progress guarantee","Monthly score review"]'::jsonb, true, 2)
on conflict (id) do update set name = excluded.name, description = excluded.description, amount_paise = excluded.amount_paise,
  billing_interval = excluded.billing_interval, duration_days = excluded.duration_days, access_tier = excluded.access_tier,
  features = excluded.features, is_active = excluded.is_active, sort_order = excluded.sort_order;

insert into public.session_prices (id, kind, seat_type, amount_paise, is_active, label) values
  ('group_seat', 'group', 'group', 29900, true, 'Group session seat'),
  ('personal_shared_seat', 'personal', 'personal_shared', 69900, true, 'Personalised session (shared, up to 3)'),
  ('personal_solo_seat', 'personal', 'personal_solo', 119900, true, 'Personalised session (solo)')
on conflict (id) do update set amount_paise = excluded.amount_paise, is_active = excluded.is_active, label = excluded.label;
