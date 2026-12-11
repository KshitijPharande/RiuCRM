"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseBusinessProfileFormData } from "@/lib/validations/business-profile";
import { collectFieldErrors, type ActionState } from "@/lib/validations/helpers";

export async function saveBusinessProfileAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const mode = formData.get("mode") === "onboarding" ? "onboarding" : "settings";
  const parsed = parseBusinessProfileFormData(formData);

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

  const { error } = await supabase.from("business_profile").upsert(
    {
      user_id: user.id,
      business_name: parsed.data.business_name,
      owner_name: parsed.data.owner_name,
      logo_url: parsed.data.logo_url,
      phone: parsed.data.phone,
      email: parsed.data.email,
      address: parsed.data.address,
      upi_id: parsed.data.upi_id,
      bank_details: parsed.data.bank_details,
      invoice_prefix: parsed.data.invoice_prefix,
      default_due_days: parsed.data.default_due_days,
    },
    { onConflict: "user_id" }
  );

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/onboarding");

  if (mode === "onboarding") {
    redirect("/");
  }

  return {
    successMessage: "Business profile saved.",
  };
}
