-- ============================================================================
-- DEVELOPMENT ONLY — DO NOT RUN IN PRODUCTION
-- Seed script: inserts sample business profile, clients, content items, tasks.
--
-- How to use in Supabase SQL Editor:
--   1. Sign up/create your test user in the app first (or Authentication -> Users).
--   2. Replace 'REPLACE_WITH_YOUR_USER_EMAIL' below with that user's email.
--   3. Run this script in Supabase -> SQL Editor.
--
-- To remove all seeded data later, run the CLEANUP block at the bottom.
-- ============================================================================

do $$
declare
  v_user_email text := 'REPLACE_WITH_YOUR_USER_EMAIL';
  v_user_id uuid;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_client_bloom uuid := gen_random_uuid();
  v_client_kora  uuid := gen_random_uuid();
  v_client_veda  uuid := gen_random_uuid();
begin
  select id into v_user_id
  from auth.users
  where email = v_user_email
  limit 1;

  if v_user_id is null then
    raise exception 'No auth.users row found for email "%". Sign up first and update v_user_email.', v_user_email;
  end if;

  -- 1. Business profile (skip if already created)
  insert into public.business_profile (
    user_id,
    business_name,
    owner_name,
    phone,
    email,
    upi_id,
    invoice_prefix
  )
  values (
    v_user_id,
    '[DEV SEED] Studio Bloom Digital',
    'Riya Sharma',
    '9876543210',
    v_user_email,
    'riyasharma@okaxis',
    'INV'
  )
  on conflict (user_id) do nothing;

  -- 2. Sample retainer clients
  insert into public.clients (
    id, user_id, name, color, instagram_handle, phone,
    drive_link, canva_link, notes, retainer_amount, billing_day, deliverables
  ) values
    (
      v_client_bloom, v_user_id,
      '[DEV SEED] Bloom Skincare', '#ec4899', '@bloomskincare.in', '919811112233',
      'https://drive.google.com', 'https://www.canva.com',
      '[DEV SEED] Prefers pastel aesthetic and morning reels.',
      25000, 5, '12 reels, 8 posts, 20 stories'
    ),
    (
      v_client_kora, v_user_id,
      '[DEV SEED] Kora Craft Coffee', '#f59e0b', '@koracraftcoffee', '919822223344',
      'https://drive.google.com', 'https://www.canva.com',
      '[DEV SEED] Weekend menu drops every Friday.',
      18000, 10, '8 reels, 6 carousels, 15 stories'
    ),
    (
      v_client_veda, v_user_id,
      '[DEV SEED] Veda Yoga Studio', '#10b981', '@vedayogastudio', '919833334455',
      'https://drive.google.com', 'https://www.canva.com',
      '[DEV SEED] Needs Hindi + English captions.',
      30000, 1, '15 reels, 10 posts, 25 stories'
    );

  -- 3. Sample content items across statuses & dates
  insert into public.content_items (
    user_id, client_id, title, type, status, due_date, post_date, caption, asset_link, approval_sent_at
  ) values
    (
      v_user_id, v_client_bloom,
      '[DEV SEED] Vitamin C serum texture reel',
      'reel', 'in_progress',
      v_today - 2, v_today + 1,
      'Glow check! Our morning vitamin C routine in 15 seconds.',
      'https://www.canva.com', null
    ),
    (
      v_user_id, v_client_bloom,
      '[DEV SEED] 3 myths about SPF carousel',
      'carousel', 'sent_for_approval',
      v_today, v_today + 2,
      'Swipe to bust the top 3 sunscreen myths.',
      'https://drive.google.com', now() - interval '4 days'
    ),
    (
      v_user_id, v_client_kora,
      '[DEV SEED] Iced matcha pour slow-mo',
      'reel', 'ready',
      v_today, v_today + 3,
      'Beat the afternoon slump with our ceremonial matcha.',
      'https://www.canva.com', null
    ),
    (
      v_user_id, v_client_kora,
      '[DEV SEED] Sunday roast poll story',
      'story', 'idea',
      v_today + 3, v_today + 4,
      null, null, null
    ),
    (
      v_user_id, v_client_veda,
      '[DEV SEED] Desk stretch for posture reel',
      'reel', 'approved',
      v_today - 1, v_today + 1,
      'Save this 2-minute desk reset for your workday.',
      'https://drive.google.com', now() - interval '2 days'
    ),
    (
      v_user_id, v_client_veda,
      '[DEV SEED] New batch schedule announcement',
      'post', 'scheduled',
      v_today - 3, v_today + 2,
      'Morning and evening batches open for registration!',
      'https://www.canva.com', now() - interval '5 days'
    );

  -- 4. Sample non-content tasks
  insert into public.tasks (user_id, client_id, title, due_date, done) values
    (v_user_id, v_client_bloom, '[DEV SEED] Send monthly insights report', v_today - 1, false),
    (v_user_id, null, '[DEV SEED] Plan next week shoot checklist', v_today, false);
end $$;

-- ============================================================================
-- CLEANUP (DEVELOPMENT ONLY) — Uncomment and run to delete all seeded rows
-- ============================================================================
-- delete from public.tasks where title like '[DEV SEED]%';
-- delete from public.clients where name like '[DEV SEED]%';
-- delete from public.business_profile where business_name like '[DEV SEED]%';
