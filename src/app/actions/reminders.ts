"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { collectFieldErrors, type ActionState } from "@/lib/validations/helpers";
import { parseReminderSettingsFormData } from "@/lib/validations/reminders";

export async function saveReminderSettingsAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = parseReminderSettingsFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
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
    .update(parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/settings");
  revalidatePath("/money");

  return { successMessage: "Reminder preferences saved." };
}
