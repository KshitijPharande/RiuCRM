-- Chunk 11: in-app reminder preferences on business_profile
alter table public.business_profile
  add column if not exists remind_overdue_items boolean not null default true,
  add column if not exists remind_due_today boolean not null default true,
  add column if not exists remind_stale_approvals boolean not null default true,
  add column if not exists remind_overdue_payments boolean not null default true,
  add column if not exists stale_approval_days int not null default 3 check (stale_approval_days between 1 and 30),
  add column if not exists payment_nudge_days int not null default 3 check (payment_nudge_days between 0 and 60);
