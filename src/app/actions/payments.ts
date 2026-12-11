"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { formatINR } from "@/lib/format";
import { roundCurrency } from "@/lib/invoice-config";
import { createClient } from "@/lib/supabase/server";
import { collectFieldErrors, type ActionState } from "@/lib/validations/helpers";
import { parsePaymentFormData } from "@/lib/validations/payment";

const uuidSchema = z.string().uuid("Invalid ID.");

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

function revalidatePaymentPaths(invoiceId: string, clientId?: string) {
  revalidatePath("/");
  revalidatePath("/money");
  revalidatePath(`/money/${invoiceId}`);
  revalidatePath("/clients");
  if (clientId) {
    revalidatePath(`/clients/${clientId}`);
  }
}

/**
 * Syncs invoices.status ('sent' | 'partially_paid' | 'paid') from payment totals.
 * Overdue is never stored; it is always computed dynamically in invoice_summary.
 */
async function syncInvoiceStoredStatus(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  invoiceId: string
) {
  const { data: summary } = await supabase
    .from("invoice_summary")
    .select("stored_status, total, paid")
    .eq("id", invoiceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!summary || summary.stored_status === "draft") return;

  const total = roundCurrency(Number(summary.total ?? 0));
  const paid = roundCurrency(Number(summary.paid ?? 0));

  const nextStatus =
    paid >= total ? "paid" : paid > 0 ? "partially_paid" : "sent";

  await supabase
    .from("invoices")
    .update({ status: nextStatus })
    .eq("id", invoiceId)
    .eq("user_id", userId)
    .neq("status", "draft");
}

export async function createPaymentAction(
  invoiceId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!uuidSchema.safeParse(invoiceId).success) {
    return { error: "Invalid invoice ID." };
  }

  const parsed = parsePaymentFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = await requireUser();

  const { data: summary, error: summaryError } = await supabase
    .from("invoice_summary")
    .select("id, client_id, stored_status, balance")
    .eq("id", invoiceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (summaryError || !summary) {
    return { error: "Invoice not found." };
  }

  if (summary.stored_status === "draft") {
    return { error: "Mark this invoice as sent before recording a payment." };
  }

  const remaining = roundCurrency(Number(summary.balance ?? 0));
  const amount = roundCurrency(parsed.data.amount);

  if (remaining <= 0) {
    return { error: "This invoice is already fully paid." };
  }

  if (amount > remaining) {
    return {
      error: `Amount exceeds the remaining balance of ${formatINR(remaining)}.`,
      fieldErrors: {
        amount: `Maximum allowed is ${formatINR(remaining)}.`,
      },
    };
  }

  const { error: insertError } = await supabase.from("payments").insert({
    user_id: user.id,
    invoice_id: invoiceId,
    amount,
    paid_on: parsed.data.paid_on,
    method: parsed.data.method,
    note: parsed.data.note,
  });

  if (insertError) {
    return { error: insertError.message };
  }

  await syncInvoiceStoredStatus(supabase, user.id, invoiceId);
  revalidatePaymentPaths(invoiceId, summary.client_id ?? undefined);

  return { successMessage: `Recorded payment of ${formatINR(amount)}.` };
}

export async function updatePaymentAction(
  paymentId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!uuidSchema.safeParse(paymentId).success) {
    return { error: "Invalid payment ID." };
  }

  const parsed = parsePaymentFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = await requireUser();

  const { data: existingPayment, error: paymentError } = await supabase
    .from("payments")
    .select("id, invoice_id, amount")
    .eq("id", paymentId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (paymentError || !existingPayment) {
    return { error: "Payment record not found." };
  }

  const { data: summary } = await supabase
    .from("invoice_summary")
    .select("id, client_id, stored_status, balance")
    .eq("id", existingPayment.invoice_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!summary) {
    return { error: "Parent invoice not found." };
  }

  const maxAllowed = roundCurrency(
    Number(summary.balance ?? 0) + Number(existingPayment.amount)
  );
  const amount = roundCurrency(parsed.data.amount);

  if (amount > maxAllowed) {
    return {
      error: `Amount exceeds the invoice balance (${formatINR(maxAllowed)} max).`,
      fieldErrors: {
        amount: `Maximum allowed is ${formatINR(maxAllowed)}.`,
      },
    };
  }

  const { error: updateError } = await supabase
    .from("payments")
    .update({
      amount,
      paid_on: parsed.data.paid_on,
      method: parsed.data.method,
      note: parsed.data.note,
    })
    .eq("id", paymentId)
    .eq("user_id", user.id);

  if (updateError) {
    return { error: updateError.message };
  }

  await syncInvoiceStoredStatus(supabase, user.id, existingPayment.invoice_id);
  revalidatePaymentPaths(
    existingPayment.invoice_id,
    summary.client_id ?? undefined
  );

  return { successMessage: "Payment updated." };
}

export async function deletePaymentAction(
  paymentId: string
): Promise<ActionState> {
  if (!uuidSchema.safeParse(paymentId).success) {
    return { error: "Invalid payment ID." };
  }

  const { supabase, user } = await requireUser();

  const { data: existingPayment, error: paymentError } = await supabase
    .from("payments")
    .select("id, invoice_id")
    .eq("id", paymentId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (paymentError || !existingPayment) {
    return { error: "Payment record not found." };
  }

  const { data: invoice } = await supabase
    .from("invoices")
    .select("client_id")
    .eq("id", existingPayment.invoice_id)
    .eq("user_id", user.id)
    .maybeSingle();

  const { error: deleteError } = await supabase
    .from("payments")
    .delete()
    .eq("id", paymentId)
    .eq("user_id", user.id);

  if (deleteError) {
    return { error: deleteError.message };
  }

  await syncInvoiceStoredStatus(supabase, user.id, existingPayment.invoice_id);
  revalidatePaymentPaths(
    existingPayment.invoice_id,
    invoice?.client_id ?? undefined
  );

  return { successMessage: "Payment deleted." };
}
