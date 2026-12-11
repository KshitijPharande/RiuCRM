-- Chunk 9: configurable default invoice due days (default 7)
alter table public.business_profile
  add column if not exists default_due_days int not null default 7
  check (default_due_days between 0 and 90);
