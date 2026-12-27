-- Blocked-term list for the automatic filter. Intentionally empty in the repository.
-- Terms are added by admins after review with native-language moderators (see DECISIONS.md D-052).
-- Example of the format:
--   insert into public.blocked_terms (term, category, action) values ('example term', 'abuse', 'hide')
--   on conflict (term) do nothing;
select 1;
