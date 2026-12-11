"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  CONTENT_STATUSES,
  SENT_FOR_APPROVAL_INDEX,
  getNextStatus,
  getStatusConfig,
  getStatusIndex,
  type ContentStatus,
} from "@/lib/content-config";
import { toDateInputValue } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { parseContentItemFormData } from "@/lib/validations/content";
import { collectFieldErrors, type ActionState } from "@/lib/validations/helpers";

export type ContentActionState = ActionState & {
  itemId?: string;
  savedClientId?: string;
};

export type StatusChangeResult = {
  error?: string;
  successMessage?: string;
  itemId?: string;
  previousStatus?: ContentStatus;
  previousApprovalSentAt?: string | null;
  nextStatus?: ContentStatus;
  nextApprovalSentAt?: string | null;
};

const uuidSchema = z.string().uuid("Invalid item ID.");
const statusSchema = z.enum(
  CONTENT_STATUSES.map((s) => s.value) as [ContentStatus, ...ContentStatus[]]
);

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return { supabase, user };
}

function resolveApprovalSentAt({
  nextStatus,
  existingApprovalSentAt,
  manualSentDate,
}: {
  nextStatus: ContentStatus;
  existingApprovalSentAt?: string | null;
  manualSentDate?: string | null;
}): string | null {
  // Moving back before "Sent for approval" always clears the sent date.
  if (getStatusIndex(nextStatus) < SENT_FOR_APPROVAL_INDEX) {
    return null;
  }

  if (manualSentDate) {
    if (
      existingApprovalSentAt &&
      toDateInputValue(existingApprovalSentAt) === manualSentDate
    ) {
      return existingApprovalSentAt;
    }
    return `${manualSentDate}T12:00:00+05:30`;
  }

  if (nextStatus === "sent_for_approval" && !existingApprovalSentAt) {
    return new Date().toISOString();
  }

  return existingApprovalSentAt ?? null;
}

function revalidateContentPaths(clientIds: string[]) {
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/clients");
  for (const id of new Set(clientIds)) {
    revalidatePath(`/clients/${id}`);
  }
}

export async function createContentItemAction(
  _prevState: ContentActionState,
  formData: FormData
): Promise<ContentActionState> {
  const parsed = parseContentItemFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = await requireUser();

  const { data: ownedClient } = await supabase
    .from("clients")
    .select("id")
    .eq("id", parsed.data.client_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!ownedClient) {
    return { error: "Selected client was not found." };
  }

  const approvalSentAt = resolveApprovalSentAt({
    nextStatus: parsed.data.status,
    manualSentDate: parsed.data.approval_sent_date,
  });

  const { data: created, error } = await supabase
    .from("content_items")
    .insert({
      user_id: user.id,
      client_id: parsed.data.client_id,
      title: parsed.data.title,
      type: parsed.data.type,
      status: parsed.data.status,
      due_date: parsed.data.due_date,
      post_date: parsed.data.post_date,
      caption: parsed.data.caption,
      asset_link: parsed.data.asset_link,
      approval_sent_at: approvalSentAt,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidateContentPaths([parsed.data.client_id]);
  return {
    successMessage: "Content item added.",
    itemId: created.id,
    savedClientId: parsed.data.client_id,
  };
}

export async function updateContentItemAction(
  itemId: string,
  _prevState: ContentActionState,
  formData: FormData
): Promise<ContentActionState> {
  if (!uuidSchema.safeParse(itemId).success) {
    return { error: "Invalid content item ID." };
  }

  const parsed = parseContentItemFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = await requireUser();

  const { data: existing, error: fetchError } = await supabase
    .from("content_items")
    .select("id, client_id, status, approval_sent_at")
    .eq("id", itemId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "Content item not found." };
  }

  if (parsed.data.client_id !== existing.client_id) {
    const { data: ownedClient } = await supabase
      .from("clients")
      .select("id")
      .eq("id", parsed.data.client_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!ownedClient) {
      return { error: "Selected client was not found." };
    }
  }

  const approvalSentAt = resolveApprovalSentAt({
    nextStatus: parsed.data.status,
    existingApprovalSentAt: existing.approval_sent_at,
    manualSentDate: parsed.data.approval_sent_date,
  });

  const { error } = await supabase
    .from("content_items")
    .update({
      client_id: parsed.data.client_id,
      title: parsed.data.title,
      type: parsed.data.type,
      status: parsed.data.status,
      due_date: parsed.data.due_date,
      post_date: parsed.data.post_date,
      caption: parsed.data.caption,
      asset_link: parsed.data.asset_link,
      approval_sent_at: approvalSentAt,
    })
    .eq("id", itemId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidateContentPaths([existing.client_id, parsed.data.client_id]);
  return {
    successMessage: "Content item updated.",
    itemId,
    savedClientId: parsed.data.client_id,
  };
}

export async function advanceContentStatusAction(
  itemId: string
): Promise<StatusChangeResult> {
  if (!uuidSchema.safeParse(itemId).success) {
    return { error: "Invalid content item ID." };
  }

  const { supabase, user } = await requireUser();

  const { data: existing, error: fetchError } = await supabase
    .from("content_items")
    .select("id, client_id, status, approval_sent_at")
    .eq("id", itemId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "Content item not found." };
  }

  const nextStatus = getNextStatus(existing.status);
  if (!nextStatus) {
    return { error: "Already marked as Posted." };
  }

  const nextApprovalSentAt = resolveApprovalSentAt({
    nextStatus,
    existingApprovalSentAt: existing.approval_sent_at,
  });

  const { error } = await supabase
    .from("content_items")
    .update({
      status: nextStatus,
      approval_sent_at: nextApprovalSentAt,
    })
    .eq("id", itemId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidateContentPaths([existing.client_id]);
  return {
    successMessage: `Moved to "${getStatusConfig(nextStatus).label}"`,
    itemId,
    previousStatus: existing.status,
    previousApprovalSentAt: existing.approval_sent_at,
    nextStatus,
    nextApprovalSentAt,
  };
}

export async function setContentStatusAction(
  itemId: string,
  targetStatus: ContentStatus,
  exactApprovalSentAt?: string | null
): Promise<StatusChangeResult> {
  if (!uuidSchema.safeParse(itemId).success) {
    return { error: "Invalid content item ID." };
  }
  if (!statusSchema.safeParse(targetStatus).success) {
    return { error: "Invalid status." };
  }

  const { supabase, user } = await requireUser();

  const { data: existing, error: fetchError } = await supabase
    .from("content_items")
    .select("id, client_id, status, approval_sent_at")
    .eq("id", itemId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "Content item not found." };
  }

  const nextApprovalSentAt =
    exactApprovalSentAt !== undefined
      ? exactApprovalSentAt
      : resolveApprovalSentAt({
          nextStatus: targetStatus,
          existingApprovalSentAt: existing.approval_sent_at,
        });

  const { error } = await supabase
    .from("content_items")
    .update({
      status: targetStatus,
      approval_sent_at: nextApprovalSentAt,
    })
    .eq("id", itemId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidateContentPaths([existing.client_id]);
  return {
    successMessage: `Moved to "${getStatusConfig(targetStatus).label}"`,
    itemId,
    previousStatus: existing.status,
    previousApprovalSentAt: existing.approval_sent_at,
    nextStatus: targetStatus,
    nextApprovalSentAt,
  };
}

export async function duplicateContentItemAction(
  itemId: string
): Promise<ContentActionState> {
  if (!uuidSchema.safeParse(itemId).success) {
    return { error: "Invalid content item ID." };
  }

  const { supabase, user } = await requireUser();

  const { data: source, error: fetchError } = await supabase
    .from("content_items")
    .select("*")
    .eq("id", itemId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !source) {
    return { error: "Content item not found." };
  }

  const { data: created, error } = await supabase
    .from("content_items")
    .insert({
      user_id: user.id,
      client_id: source.client_id,
      title: `${source.title} (copy)`.slice(0, 200),
      type: source.type,
      status: "idea",
      due_date: source.due_date,
      post_date: source.post_date,
      caption: source.caption,
      asset_link: source.asset_link,
      approval_sent_at: null,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidateContentPaths([source.client_id]);
  return {
    successMessage: "Content item duplicated.",
    itemId: created.id,
    savedClientId: source.client_id,
  };
}

export async function deleteContentItemAction(
  itemId: string
): Promise<ActionState> {
  if (!uuidSchema.safeParse(itemId).success) {
    return { error: "Invalid content item ID." };
  }

  const { supabase, user } = await requireUser();

  const { data: existing } = await supabase
    .from("content_items")
    .select("client_id")
    .eq("id", itemId)
    .eq("user_id", user.id)
    .maybeSingle();

  const { error } = await supabase
    .from("content_items")
    .delete()
    .eq("id", itemId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  if (existing?.client_id) {
    revalidateContentPaths([existing.client_id]);
  } else {
    revalidateContentPaths([]);
  }

  return { successMessage: "Content item deleted." };
}
