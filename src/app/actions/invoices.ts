"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { addDaysYmd, getTodayISTDateString } from "@/lib/date";
import {
  generateDraftInvoiceNumber,
  roundCurrency,
} from "@/lib/invoice-config";
import { createClient } from "@/lib/supabase/server";
import { collectFieldErrors } from "@/lib/validations/helpers";
import {
  invoicePayloadSchema,
  type InvoicePayload,
} from "@/lib/validations/invoice";

export type InvoiceActionResult = {
  error?: string;
  fieldErrors?: Record<string, string>;
  successMessage?: string;
  invoiceId?: string;
  invoiceNumber?: string;
};

const uuidSchema = z.string().uuid("Invalid invoice ID.");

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

function revalidateInvoicePaths(invoiceId?: string) {
  revalidatePath("/");
  revalidatePath("/money");
  revalidatePath("/clients");
  if (invoiceId) {
    revalidatePath(`/money/${invoiceId}`);
    revalidatePath(`/money/${invoiceId}/edit`);
  }
}

export async function createInvoiceAction(
  payload: InvoicePayload
): Promise<InvoiceActionResult> {
  const parsed = invoicePayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Please check the invoice fields.",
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

  const { data: createdInvoice, error: insertError } = await supabase
    .from("invoices")
    .insert({
      user_id: user.id,
      client_id: parsed.data.client_id,
      number: generateDraftInvoiceNumber(),
      issue_date: parsed.data.issue_date,
      due_date: parsed.data.due_date,
      period_label: parsed.data.period_label,
      status: "draft",
      discount: roundCurrency(parsed.data.discount),
      notes: parsed.data.notes,
    })
    .select("id")
    .single();

  if (insertError || !createdInvoice) {
    return { error: insertError?.message ?? "Could not create invoice." };
  }

  const lineRows = parsed.data.items.map((item) => ({
    user_id: user.id,
    invoice_id: createdInvoice.id,
    description: item.description,
    quantity: roundCurrency(item.quantity),
    rate: roundCurrency(item.rate),
  }));

  const { error: itemsError } = await supabase
    .from("invoice_items")
    .insert(lineRows);

  if (itemsError) {
    await supabase
      .from("invoices")
      .delete()
      .eq("id", createdInvoice.id)
      .eq("user_id", user.id);
    return { error: itemsError.message };
  }

  revalidateInvoicePaths(createdInvoice.id);
  return {
    successMessage: "Draft invoice saved.",
    invoiceId: createdInvoice.id,
  };
}

export async function updateInvoiceAction(
  invoiceId: string,
  payload: InvoicePayload
): Promise<InvoiceActionResult> {
  if (!uuidSchema.safeParse(invoiceId).success) {
    return { error: "Invalid invoice ID." };
  }

  const parsed = invoicePayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Please check the invoice fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = await requireUser();

  const { data: existing, error: fetchError } = await supabase
    .from("invoices")
    .select("id, status")
    .eq("id", invoiceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "Invoice not found." };
  }

  if (existing.status !== "draft") {
    return { error: "Only draft invoices can be edited." };
  }

  const { data: ownedClient } = await supabase
    .from("clients")
    .select("id")
    .eq("id", parsed.data.client_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!ownedClient) {
    return { error: "Selected client was not found." };
  }

  const { error: updateError } = await supabase
    .from("invoices")
    .update({
      client_id: parsed.data.client_id,
      issue_date: parsed.data.issue_date,
      due_date: parsed.data.due_date,
      period_label: parsed.data.period_label,
      discount: roundCurrency(parsed.data.discount),
      notes: parsed.data.notes,
    })
    .eq("id", invoiceId)
    .eq("user_id", user.id)
    .eq("status", "draft");

  if (updateError) {
    return { error: updateError.message };
  }

  const { error: deleteItemsError } = await supabase
    .from("invoice_items")
    .delete()
    .eq("invoice_id", invoiceId)
    .eq("user_id", user.id);

  if (deleteItemsError) {
    return { error: deleteItemsError.message };
  }

  const lineRows = parsed.data.items.map((item) => ({
    user_id: user.id,
    invoice_id: invoiceId,
    description: item.description,
    quantity: roundCurrency(item.quantity),
    rate: roundCurrency(item.rate),
  }));

  const { error: insertItemsError } = await supabase
    .from("invoice_items")
    .insert(lineRows);

  if (insertItemsError) {
    return { error: insertItemsError.message };
  }

  revalidateInvoicePaths(invoiceId);
  return {
    successMessage: "Draft invoice updated.",
    invoiceId,
  };
}

export async function markInvoiceAsSentAction(
  invoiceId: string
): Promise<InvoiceActionResult> {
  if (!uuidSchema.safeParse(invoiceId).success) {
    return { error: "Invalid invoice ID." };
  }

  const { supabase, user } = await requireUser();

  const { data: existing, error: fetchError } = await supabase
    .from("invoices")
    .select("id, status, number")
    .eq("id", invoiceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "Invoice not found." };
  }

  if (existing.status !== "draft") {
    return { error: `Invoice ${existing.number} is already sent.` };
  }

  const { data: items } = await supabase
    .from("invoice_items")
    .select("id")
    .eq("invoice_id", invoiceId)
    .eq("user_id", user.id);

  if (!items || items.length === 0) {
    return { error: "Add at least one line item before marking as sent." };
  }

  // Allocate sequential INV-XXX number from the database function on finalize.
  const { data: assignedNumber, error: rpcError } = await supabase.rpc(
    "next_invoice_number"
  );

  if (rpcError || !assignedNumber) {
    return {
      error: rpcError?.message ?? "Could not generate an invoice number.",
    };
  }

  const { error: updateError } = await supabase
    .from("invoices")
    .update({
      status: "sent",
      number: assignedNumber,
    })
    .eq("id", invoiceId)
    .eq("user_id", user.id)
    .eq("status", "draft");

  if (updateError) {
    return { error: updateError.message };
  }

  revalidateInvoicePaths(invoiceId);
  return {
    successMessage: `Invoice ${assignedNumber} marked as sent.`,
    invoiceId,
    invoiceNumber: assignedNumber,
  };
}

export async function duplicateInvoiceAction(
  invoiceId: string
): Promise<InvoiceActionResult> {
  if (!uuidSchema.safeParse(invoiceId).success) {
    return { error: "Invalid invoice ID." };
  }

  const { supabase, user } = await requireUser();

  const [
    { data: source, error: fetchError },
    { data: sourceItems, error: itemsError },
    { data: profile },
  ] = await Promise.all([
    supabase
      .from("invoices")
      .select("*")
      .eq("id", invoiceId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("invoice_items")
      .select("*")
      .eq("invoice_id", invoiceId)
      .eq("user_id", user.id),
    supabase
      .from("business_profile")
      .select("default_due_days")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (fetchError || !source) {
    return { error: "Invoice not found." };
  }
  if (itemsError) {
    return { error: itemsError.message };
  }

  const todayIST = getTodayISTDateString(0);
  const dueDays = profile?.default_due_days ?? 7;
  const dueDateIST = addDaysYmd(todayIST, dueDays);

  const { data: created, error: createError } = await supabase
    .from("invoices")
    .insert({
      user_id: user.id,
      client_id: source.client_id,
      number: generateDraftInvoiceNumber(),
      issue_date: todayIST,
      due_date: dueDateIST,
      period_label: source.period_label,
      status: "draft",
      discount: source.discount,
      notes: source.notes,
    })
    .select("id")
    .single();

  if (createError || !created) {
    return { error: createError?.message ?? "Could not duplicate invoice." };
  }

  if (sourceItems && sourceItems.length > 0) {
    const copiedItems = sourceItems.map((item) => ({
      user_id: user.id,
      invoice_id: created.id,
      description: item.description,
      quantity: item.quantity,
      rate: item.rate,
    }));

    const { error: copyItemsError } = await supabase
      .from("invoice_items")
      .insert(copiedItems);

    if (copyItemsError) {
      await supabase
        .from("invoices")
        .delete()
        .eq("id", created.id)
        .eq("user_id", user.id);
      return { error: copyItemsError.message };
    }
  }

  revalidateInvoicePaths(created.id);
  return {
    successMessage: "Invoice duplicated as a new draft.",
    invoiceId: created.id,
  };
}

export async function deleteDraftInvoiceAction(
  invoiceId: string
): Promise<InvoiceActionResult> {
  if (!uuidSchema.safeParse(invoiceId).success) {
    return { error: "Invalid invoice ID." };
  }

  const { supabase, user } = await requireUser();

  const { data: existing, error: fetchError } = await supabase
    .from("invoices")
    .select("id, status")
    .eq("id", invoiceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "Invoice not found." };
  }

  if (existing.status !== "draft") {
    return {
      error:
        "Sent invoices cannot be deleted so sequential invoice numbers are never skipped.",
    };
  }

  const { error: deleteError } = await supabase
    .from("invoices")
    .delete()
    .eq("id", invoiceId)
    .eq("user_id", user.id)
    .eq("status", "draft");

  if (deleteError) {
    return { error: deleteError.message };
  }

  revalidateInvoicePaths();
  return { successMessage: "Draft invoice deleted." };
}
