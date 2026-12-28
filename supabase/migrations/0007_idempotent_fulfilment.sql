-- 0007: one subscription and one payment per order. Webhooks can arrive twice at the same moment.
-- Remove any duplicates that were created before this rule existed, then enforce it.
delete from public.subscriptions s
using public.subscriptions t
where s.order_id is not null and s.order_id = t.order_id and s.created_at > t.created_at;

delete from public.payments p
using public.payments q
where p.order_id = q.order_id and p.created_at > q.created_at;

create unique index if not exists subscriptions_one_per_order on public.subscriptions(order_id) where order_id is not null;
create unique index if not exists payments_one_per_order on public.payments(order_id);
