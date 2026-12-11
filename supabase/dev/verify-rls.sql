-- ============================================================================
-- DEVELOPMENT ONLY — RLS ISOLATION TEST (Supabase SQL Editor)
--
-- Proves that User B cannot read or mutate User A's rows.
-- Everything runs inside a transaction that rolls back at the end (no leftovers).
--
-- Before running:
--   Create two test accounts in your app or Supabase -> Authentication -> Users,
--   then replace the two placeholder emails below.
-- ============================================================================

begin;

do $$
declare
  v_user_a_email text := 'USER_A_EMAIL@example.com';
  v_user_b_email text := 'USER_B_EMAIL@example.com';
  v_user_a uuid;
  v_user_b uuid;
  v_client_a_id uuid;
  v_count_a int;
  v_count_b int;
  v_updated_rows int;
begin
  select id into v_user_a from auth.users where email = v_user_a_email limit 1;
  select id into v_user_b from auth.users where email = v_user_b_email limit 1;

  if v_user_a is null or v_user_b is null then
    raise exception 'Both test users must exist in auth.users. Check v_user_a_email and v_user_b_email.';
  end if;

  if v_user_a = v_user_b then
    raise exception 'User A and User B must be two different accounts.';
  end if;

  -- Act as User A (simulating PostgREST JWT context)
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);

  insert into public.clients (user_id, name, retainer_amount)
  values (v_user_a, '__RLS_TEST_CLIENT__', 10000)
  returning id into v_client_a_id;

  select count(*) into v_count_a from public.clients where id = v_client_a_id;
  if v_count_a <> 1 then
    raise exception 'FAIL: User A could not read own inserted client.';
  end if;

  -- Switch to User B
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text, true);

  select count(*) into v_count_b from public.clients where id = v_client_a_id;
  if v_count_b <> 0 then
    raise exception 'FAIL: User B read % rows belonging to User A!', v_count_b;
  end if;

  -- Verify User B cannot update User A's row
  update public.clients set name = 'HACKED' where id = v_client_a_id;
  get diagnostics v_updated_rows = row_count;
  if v_updated_rows <> 0 then
    raise exception 'FAIL: User B updated % rows belonging to User A!', v_updated_rows;
  end if;

  raise notice 'PASS: RLS verified — User A sees 1 row, User B sees 0 rows and updated 0 rows.';
end $$;

rollback;
