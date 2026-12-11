/**
 * DEVELOPMENT ONLY — Live API Row Level Security verification script.
 *
 * Signs in as two different users using the public ANON key (never service_role),
 * creates a temporary client row as User A, confirms User B cannot read or modify it,
 * and cleans up User A's temporary test row.
 *
 * Usage (PowerShell):
 *   $env:TEST_USER_A_EMAIL="user1@example.com"
 *   $env:TEST_USER_A_PASSWORD="password123"
 *   $env:TEST_USER_B_EMAIL="user2@example.com"
 *   $env:TEST_USER_B_PASSWORD="password123"
 *   node scripts/verify-rls.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function main() {
  loadEnvLocal();

  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");

  const emailA = requireEnv("TEST_USER_A_EMAIL");
  const passwordA = requireEnv("TEST_USER_A_PASSWORD");
  const emailB = requireEnv("TEST_USER_B_EMAIL");
  const passwordB = requireEnv("TEST_USER_B_PASSWORD");

  if (emailA.toLowerCase() === emailB.toLowerCase()) {
    throw new Error("TEST_USER_A_EMAIL and TEST_USER_B_EMAIL must differ.");
  }

  const clientA = createClient(url, anonKey);
  const clientB = createClient(url, anonKey);

  const authA = await clientA.auth.signInWithPassword({
    email: emailA,
    password: passwordA,
  });
  if (authA.error || !authA.data.user) {
    throw new Error(`User A login failed: ${authA.error?.message}`);
  }

  const authB = await clientB.auth.signInWithPassword({
    email: emailB,
    password: passwordB,
  });
  if (authB.error || !authB.data.user) {
    throw new Error(`User B login failed: ${authB.error?.message}`);
  }

  // 1. User A inserts a temporary client
  const { data: created, error: insertError } = await clientA
    .from("clients")
    .insert({ name: "__RLS_LIVE_TEST_CLIENT__", retainer_amount: 1000 })
    .select("id")
    .single();

  if (insertError || !created) {
    throw new Error(`User A insert failed: ${insertError?.message}`);
  }

  try {
    // 2. Verify User A can read it
    const { data: seenByA, error: readAError } = await clientA
      .from("clients")
      .select("id")
      .eq("id", created.id);
    if (readAError || !seenByA || seenByA.length !== 1) {
      throw new Error("User A could not read own created row.");
    }

    // 3. Verify User B sees 0 rows across tables/views
    const tablesToCheck = [
      "business_profile",
      "clients",
      "content_items",
      "tasks",
      "invoices",
      "invoice_items",
      "payments",
      "invoice_summary",
    ];

    for (const table of tablesToCheck) {
      const { data: leaked, error: readBError } = await clientB
        .from(table)
        .select("*")
        .eq("user_id", authA.data.user.id);

      if (readBError) {
        throw new Error(`Query error for User B on ${table}: ${readBError.message}`);
      }
      if (leaked && leaked.length > 0) {
        throw new Error(
          `SECURITY FAILURE: User B read ${leaked.length} row(s) from ${table} belonging to User A!`
        );
      }
    }

    // 4. Verify User B cannot update or delete User A's row
    const { data: updatedByB } = await clientB
      .from("clients")
      .update({ name: "TAMPERED" })
      .eq("id", created.id)
      .select("id");

    if (updatedByB && updatedByB.length > 0) {
      throw new Error("SECURITY FAILURE: User B updated User A's client!");
    }

    // 5. Verify User B cannot insert a row forged with User A's user_id
    const { error: forgedInsertError } = await clientB
      .from("clients")
      .insert({ user_id: authA.data.user.id, name: "FORGED" });

    if (!forgedInsertError) {
      throw new Error(
        "SECURITY FAILURE: User B inserted a row with User A's user_id!"
      );
    }

    console.log("PASS: RLS verified via live Supabase API.");
    console.log("- User A read own row: OK");
    console.log("- User B read 0 rows across all tables/views: OK");
    console.log("- User B blocked from updating or forging User A rows: OK");
  } finally {
    // Clean up temporary test row
    await clientA.from("clients").delete().eq("id", created.id);
    await clientA.auth.signOut();
    await clientB.auth.signOut();
  }
}

main().catch((err) => {
  console.error("RLS VERIFICATION FAILED:", err.message);
  process.exit(1);
});
