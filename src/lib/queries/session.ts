import { cache } from "react";
import { redirect } from "next/navigation";
import { isAllowedEmail } from "@/lib/auth/access";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Deduplicated per-request auth + business profile lookup shared between
 * (app)/layout.tsx and individual Server Component pages.
 */
export const getUserAndProfile = cache(async () => {
  if (!isSupabaseConfigured()) {
    redirect("/login?error=missing_env");
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !isAllowedEmail(user.email)) {
    if (user && !isAllowedEmail(user.email)) {
      await supabase.auth.signOut();
    }
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("business_profile")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  return {
    supabase,
    user,
    profile,
    profileError,
  };
});
