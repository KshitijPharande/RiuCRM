"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { parseClientFormData } from "@/lib/validations/client";
import { collectFieldErrors, type ActionState } from "@/lib/validations/helpers";

export type ClientActionState = ActionState & {
  clientId?: string;
};

const uuidSchema = z.string().uuid("Invalid client ID.");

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

export async function createClientAction(
  _prevState: ClientActionState,
  formData: FormData
): Promise<ClientActionState> {
  const parsed = parseClientFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("clients")
    .insert({
      user_id: user.id,
      ...parsed.data,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/clients");
  return {
    successMessage: "Client added.",
    clientId: data.id,
  };
}

export async function updateClientAction(
  clientId: string,
  _prevState: ClientActionState,
  formData: FormData
): Promise<ClientActionState> {
  if (!uuidSchema.safeParse(clientId).success) {
    return { error: "Invalid client ID." };
  }

  const parsed = parseClientFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("clients")
    .update(parsed.data)
    .eq("id", clientId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/clients");
  revalidatePath(`/clients/${clientId}`);

  return {
    successMessage: "Client updated.",
    clientId,
  };
}

export async function toggleArchiveClientAction(
  clientId: string,
  archived: boolean
): Promise<ActionState> {
  if (!uuidSchema.safeParse(clientId).success) {
    return { error: "Invalid client ID." };
  }

  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("clients")
    .update({ archived })
    .eq("id", clientId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/clients");
  revalidatePath(`/clients/${clientId}`);

  return {
    successMessage: archived ? "Client archived." : "Client restored.",
  };
}

export async function deleteClientPermanentlyAction(
  clientId: string
): Promise<ActionState> {
  if (!uuidSchema.safeParse(clientId).success) {
    return { error: "Invalid client ID." };
  }

  const { supabase, user } = await requireUser();

  const { data: existingClient, error: fetchError } = await supabase
    .from("clients")
    .select("id, archived")
    .eq("id", clientId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    return { error: fetchError.message };
  }

  if (!existingClient) {
    return { error: "Client not found." };
  }

  if (!existingClient.archived) {
    return {
      error:
        "Archive this client first before permanently deleting them.",
    };
  }

  const { count, error: invoiceCheckError } = await supabase
    .from("invoices")
    .select("id", { count: "exact", head: true })
    .eq("client_id", clientId)
    .eq("user_id", user.id);

  if (invoiceCheckError) {
    return { error: invoiceCheckError.message };
  }

  if ((count ?? 0) > 0) {
    return {
      error:
        "This client has existing invoices and cannot be permanently deleted. Keep them archived so your invoice records stay intact.",
    };
  }

  const { error: deleteError } = await supabase
    .from("clients")
    .delete()
    .eq("id", clientId)
    .eq("user_id", user.id);

  if (deleteError) {
    if (deleteError.code === "23503") {
      return {
        error:
          "This client has existing invoices and cannot be permanently deleted.",
      };
    }
    return { error: deleteError.message };
  }

  revalidatePath("/clients");
  return { successMessage: "Client permanently deleted." };
}
