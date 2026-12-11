-- =====================================================
-- Freelancer Content + Invoice Manager : Supabase schema
-- Run this in Supabase -> SQL Editor
-- Solo user, no GST, monthly retainer clients
-- =====================================================

-- ---------- ENUMS ----------
create type content_type   as enum ('story', 'post', 'reel', 'carousel');
create type content_status as enum (
  'idea', 'in_progress', 'ready', 'sent_for_approval', 'approved', 'scheduled', 'posted'
);
create type invoice_status as enum ('draft', 'sent', 'partially_paid', 'paid');
create type payment_method as enum ('upi', 'bank', 'cash', 'other');

-- ---------- BUSINESS PROFILE (one row per user) ----------
create table business_profile (
  user_id              uuid primary key default auth.uid() references auth.users on delete cascade,
  business_name        text not null,
  owner_name           text,
  logo_url             text,
  phone                text,
  email                text,
  address              text,
  upi_id               text,
  bank_details         text,
  invoice_prefix       text not null default 'INV',
  next_invoice_number  int  not null default 1 check (next_invoice_number >= 1),
  default_due_days     int  not null default 7 check (default_due_days between 0 and 90),
  remind_overdue_items    boolean not null default true,
  remind_due_today        boolean not null default true,
  remind_stale_approvals  boolean not null default true,
  remind_overdue_payments boolean not null default true,
  stale_approval_days     int not null default 3 check (stale_approval_days between 1 and 30),
  payment_nudge_days      int not null default 3 check (payment_nudge_days between 0 and 60),
  ai_memory               text,
  ai_love_notes           text,
  created_at           timestamptz not null default now()
);

-- ---------- CLIENTS ----------
create table clients (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users on delete cascade,
  name              text not null,
  color             text not null default '#6366f1',   -- calendar color tag
  instagram_handle  text,
  phone             text,                               -- for WhatsApp links
  drive_link        text,                               -- brand folder
  canva_link        text,
  notes             text,
  -- retainer info
  retainer_amount   numeric(12,2),                      -- monthly fee in INR
  billing_day       int check (billing_day between 1 and 28),
  deliverables      text,                               -- e.g. "12 reels, 8 posts, 20 stories"
  -- archive instead of delete
  archived          boolean not null default false,
  created_at        timestamptz not null default now()
);
create index on clients (user_id, archived);

-- ---------- CONTENT ITEMS ----------
create table content_items (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users on delete cascade,
  client_id           uuid not null references clients on delete cascade,
  title               text not null,
  type                content_type   not null default 'post',
  status              content_status not null default 'idea',
  due_date            date,                 -- when SHE must finish it
  post_date           date,                 -- when it goes live
  caption             text,
  asset_link          text,                 -- Drive / Canva link
  approval_sent_at    timestamptz,          -- for "waiting on client" nudges
  created_at          timestamptz not null default now()
);
create index on content_items (user_id, due_date);
create index on content_items (user_id, post_date);
create index on content_items (client_id, status);

-- ---------- TASKS (non-content to-dos) ----------
create table tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  client_id   uuid references clients on delete set null,
  title       text not null,
  due_date    date,
  done        boolean not null default false,
  created_at  timestamptz not null default now()
);
create index on tasks (user_id, done, due_date);

-- ---------- INVOICES ----------
create table invoices (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  client_id     uuid not null references clients on delete restrict,  -- keep invoices if client archived
  number        text not null,                  -- assign 'DRAFT-...' while draft, call next_invoice_number() on send
  issue_date    date not null default (now() at time zone 'Asia/Kolkata')::date,
  due_date      date not null,
  period_label  text,                           -- e.g. "March 2026"
  status        invoice_status not null default 'draft',
  discount      numeric(12,2) not null default 0 check (discount >= 0),
  notes         text,
  created_at    timestamptz not null default now(),
  unique (user_id, number)
);
create index on invoices (user_id, status, due_date);

create table invoice_items (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  invoice_id   uuid not null references invoices on delete cascade,
  description  text not null,
  quantity     numeric(10,2) not null default 1 check (quantity > 0),
  rate         numeric(12,2) not null check (rate >= 0)
);
create index on invoice_items (invoice_id);

-- ---------- PAYMENTS (supports partial payments) ----------
create table payments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  invoice_id   uuid not null references invoices on delete cascade,
  amount       numeric(12,2) not null check (amount > 0),
  paid_on      date not null default (now() at time zone 'Asia/Kolkata')::date,
  method       payment_method not null default 'upi',
  note         text
);
create index on payments (invoice_id);

-- =====================================================
-- ROW LEVEL SECURITY  (each user only sees own rows)
-- =====================================================
alter table business_profile enable row level security;
alter table clients          enable row level security;
alter table content_items    enable row level security;
alter table tasks            enable row level security;
alter table invoices         enable row level security;
alter table invoice_items    enable row level security;
alter table payments         enable row level security;

create policy "own rows" on business_profile for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on clients          for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on content_items    for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on tasks            for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on invoices         for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on invoice_items    for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on payments         for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =====================================================
-- AUTO INVOICE NUMBER:  select next_invoice_number();  -> 'INV-001'
-- =====================================================
create or replace function next_invoice_number()
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  prefix text;
  n int;
begin
  update business_profile
     set next_invoice_number = next_invoice_number + 1
   where user_id = auth.uid()
  returning invoice_prefix, next_invoice_number - 1 into prefix, n;

  if prefix is null then
    raise exception 'Create your business profile first';
  end if;

  return prefix || '-' || lpad(n::text, 3, '0');
end;
$$;

-- =====================================================
-- INVOICE TOTALS VIEW
-- total, paid, balance, and calculated status (overdue is never stored)
-- =====================================================
create or replace view invoice_summary
with (security_invoker = true) as
select
  i.id,
  i.user_id,
  i.client_id,
  i.number,
  i.issue_date,
  i.due_date,
  i.period_label,
  i.status                                   as stored_status,
  coalesce(it.subtotal, 0)                   as subtotal,
  i.discount,
  coalesce(it.subtotal, 0) - i.discount      as total,
  coalesce(p.paid, 0)                        as paid,
  coalesce(it.subtotal, 0) - i.discount - coalesce(p.paid, 0) as balance,
  case
    when i.status = 'draft' then 'draft'
    when coalesce(it.subtotal, 0) - i.discount - coalesce(p.paid, 0) <= 0 then 'paid'
    when i.due_date < (now() at time zone 'Asia/Kolkata')::date then 'overdue'
    when coalesce(p.paid, 0) > 0 then 'partially_paid'
    else 'sent'
  end                                        as display_status,
  case
    when i.status = 'draft' then 0
    when coalesce(it.subtotal, 0) - i.discount - coalesce(p.paid, 0) <= 0 then 0
    else greatest((now() at time zone 'Asia/Kolkata')::date - i.due_date, 0)
  end                                        as days_overdue
from invoices i
left join (select invoice_id, sum(quantity * rate) as subtotal from invoice_items group by invoice_id) it
       on it.invoice_id = i.id
left join (select invoice_id, sum(amount) as paid from payments group by invoice_id) p
       on p.invoice_id = i.id;

-- =====================================================
-- HOME PAGE MONEY STRIP
-- received this month / pending / overdue
-- =====================================================
create or replace view money_overview
with (security_invoker = true) as
select
  auth.uid() as user_id,
  (select coalesce(sum(amount), 0) from payments
    where user_id = auth.uid()
      and paid_on >= date_trunc('month', (now() at time zone 'Asia/Kolkata')::date)::date
      and paid_on < (date_trunc('month', (now() at time zone 'Asia/Kolkata')::date) + interval '1 month')::date) as received_this_month,
  (select coalesce(sum(balance), 0) from invoice_summary
    where user_id = auth.uid() and display_status in ('sent', 'partially_paid')) as pending,
  (select coalesce(sum(balance), 0) from invoice_summary
    where user_id = auth.uid() and display_status = 'overdue') as overdue,
  (select coalesce(sum(retainer_amount), 0) from clients
    where user_id = auth.uid() and archived = false) as expected_monthly_retainers;
