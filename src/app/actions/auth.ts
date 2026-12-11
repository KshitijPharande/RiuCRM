"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  PRIMARY_USER_EMAIL,
  isAllowedEmail,
  normalizeAuthEmail,
} from "@/lib/auth/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { collectFieldErrors, type ActionState } from "@/lib/validations/helpers";

export type AuthActionState = ActionState;

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

const setupPasswordSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long.")
      .max(128, "Password is too long."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters long.")
      .max(128, "Password is too long."),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match.",
    path: ["confirmPassword"],
  });

function getSafeNextPath(nextParam?: string | null): string {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return "/";
  }
  return nextParam;
}

export async function isPrimaryUserActivated(): Promise<boolean> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return false;
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 100,
    });
    if (error || !data?.users) return false;
    return data.users.some(
      (u) => normalizeAuthEmail(u.email) === PRIMARY_USER_EMAIL
    );
  } catch {
    return false;
  }
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured yet. Add your environment variables first.",
    };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      error: "Please check the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const email = normalizeAuthEmail(parsed.data.email);
  if (!isAllowedEmail(email)) {
    return {
      error: "This workspace is private and restricted to authorized emails.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  redirect(getSafeNextPath(parsed.data.next));
}

export async function setupRiaPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase is not configured yet. Add your environment variables first.",
    };
  }

  const parsed = setupPasswordSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const email = normalizeAuthEmail(parsed.data.email);
  if (email !== PRIMARY_USER_EMAIL) {
    return {
      error: `Only ${PRIMARY_USER_EMAIL} can complete first-time setup here.`,
      fieldErrors: { email: `Use ${PRIMARY_USER_EMAIL}` },
    };
  }

  const admin = createAdminClient();
  const { data: existingList, error: listError } =
    await admin.auth.admin.listUsers({
      page: 1,
      perPage: 100,
    });

  if (listError) {
    return { error: listError.message };
  }

  const alreadyExists = (existingList?.users ?? []).some(
    (u) => normalizeAuthEmail(u.email) === PRIMARY_USER_EMAIL
  );

  if (alreadyExists) {
    return {
      error: "Your password is already set. Please log in instead.",
    };
  }

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email: PRIMARY_USER_EMAIL,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        full_name: "Ria",
      },
    });

  if (createError || !created.user) {
    return {
      error: createError?.message ?? "Could not create your account.",
    };
  }

  // Seed an empty starter profile so Ria enters a clean, blank CRM right away.
  await admin.from("business_profile").upsert(
    {
      user_id: created.user.id,
      business_name: "Ria's Studio",
      owner_name: "Ria",
      email: PRIMARY_USER_EMAIL,
      invoice_prefix: "INV",
      default_due_days: 7,
    },
    { onConflict: "user_id" }
  );

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: PRIMARY_USER_EMAIL,
    password: parsed.data.password,
  });

  if (signInError) {
    return { error: signInError.message };
  }

  redirect("/");
}

export async function changePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase is not configured." };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });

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

  if (authError || !user || !user.email) {
    redirect("/login");
  }

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });

  if (verifyError) {
    return {
      error: "Current password is incorrect.",
      fieldErrors: { currentPassword: "Incorrect current password." },
    };
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (updateError) {
    return { error: updateError.message };
  }

  return { successMessage: "Your password has been updated!" };
}

export async function signOutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
