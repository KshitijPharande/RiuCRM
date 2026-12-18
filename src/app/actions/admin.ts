"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  PRIMARY_USER_EMAIL,
  isSecretAdminEmail,
  normalizeAuthEmail,
} from "@/lib/auth/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { parseXitibotSettingsFormData } from "@/lib/validations/ai-settings";
import { collectFieldErrors, type ActionState } from "@/lib/validations/helpers";

export async function saveRiaXitibotConfigAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  if (!isSecretAdminEmail(user.email)) {
    return { error: "Unauthorized." };
  }

  const parsed = parseXitibotSettingsFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please check the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const admin = createAdminClient();
  const { data: usersPage, error: listError } =
    await admin.auth.admin.listUsers({
      page: 1,
      perPage: 100,
    });

  if (listError) {
    return { error: listError.message };
  }

  const riaUser = (usersPage?.users ?? []).find(
    (u) => normalizeAuthEmail(u.email) === PRIMARY_USER_EMAIL
  );

  if (!riaUser) {
    return {
      error: "Ria has not completed her first-time password setup yet.",
    };
  }

  const { error } = await admin
    .from("business_profile")
    .update({
      ai_memory: parsed.data.ai_memory,
      ai_love_notes: parsed.data.ai_love_notes,
    })
    .eq("user_id", riaUser.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/", "layout");
  revalidatePath("/");

  return {
    successMessage: "Saved to Ria's Xitibot memory & love notes!",
  };
}
