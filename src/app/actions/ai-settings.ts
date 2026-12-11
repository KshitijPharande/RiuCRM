"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseHorizonSettingsFormData } from "@/lib/validations/ai-settings";
import { collectFieldErrors, type ActionState } from "@/lib/validations/helpers";

export async function saveHorizonSettingsAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = parseHorizonSettingsFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please check the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { error } = await supabase
    .from("business_profile")
    .update({
      ai_memory: parsed.data.ai_memory,
      ai_love_notes: parsed.data.ai_love_notes,
    })
    .eq("user_id", user.id);

  if (error) {
    if (error.message.includes("ai_memory") || error.message.includes("ai_love_notes")) {
      return {
        error:
          "Run supabase/migrations/20261208_horizon_ai_memory.sql in your Supabase SQL Editor first to enable saved Horizon memory.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/settings");

  return { successMessage: "Horizon memory saved!" };
}
