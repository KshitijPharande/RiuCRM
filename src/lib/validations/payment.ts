import { z } from "zod";
import { PAYMENT_METHODS } from "@/lib/invoice-config";

const paymentMethodValues = PAYMENT_METHODS.map((m) => m.value) as [
  (typeof PAYMENT_METHODS)[number]["value"],
  ...(typeof PAYMENT_METHODS)[number]["value"][],
];

function emptyToNull(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const paymentSchema = z.object({
  amount: z
    .number({ message: "Enter a valid amount." })
    .finite("Enter a valid amount.")
    .positive("Amount must be greater than ₹0.")
    .max(999999999, "Amount is too large."),
  paid_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid payment date."),
  method: z.enum(paymentMethodValues, {
    message: "Select a payment method.",
  }),
  note: z.string().max(500, "Note is too long.").nullable(),
});

export function parsePaymentFormData(formData: FormData) {
  const rawAmount = formData.get("amount");
  const parsedAmount =
    typeof rawAmount === "string" && rawAmount.trim().length > 0
      ? Number(rawAmount.trim())
      : NaN;

  return paymentSchema.safeParse({
    amount: parsedAmount,
    paid_on:
      typeof formData.get("paid_on") === "string"
        ? formData.get("paid_on")
        : "",
    method:
      typeof formData.get("method") === "string"
        ? formData.get("method")
        : "upi",
    note: emptyToNull(formData.get("note")),
  });
}
