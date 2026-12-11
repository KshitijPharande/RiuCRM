-- Horizon AI: standing memory & personal notes from Kshitij on business_profile
alter table public.business_profile
  add column if not exists ai_memory text,
  add column if not exists ai_love_notes text;
