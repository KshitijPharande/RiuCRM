import { z } from "zod";
import { roundCurrency } from "@/lib/invoice-config";

export const invoiceLineItemSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Enter a line item description.")
    .max(300, "Description is too long."),
  quantity: z
    .number({ message: "Enter a valid quantity." })
    .finite("Enter a valid quantity.")
    .positive("Quantity must be greater than 0.")
    .max(100000, "Quantity is too large."),
  rate: z
    .number({ message: "Enter a valid rate." })
    .finite("Enter a valid rate.")
    .min(0, "Rate cannot be negative.")
    .max(999999999, "Rate is too large."),
});

export const invoicePayloadSchema = z
  .object({
    client_id: z.string().uuid("Pick a client."),
    issue_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid issue date."),
    due_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid due date."),
    period_label: z
      .string()
      .trim()
      .max(80, "Period label is too long.")
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    discount: z
      .number({ message: "Enter a valid discount." })
      .finite("Enter a valid discount.")
      .min(0, "Discount cannot be negative.")
      .max(999999999, "Discount is too large."),
    notes: z
      .string()
      .trim()
      .max(2000, "Notes are too long.")
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    items: z
      .array(invoiceLineItemSchema)
      .min(1, "Add at least one line item.")
      .max(50, "Maximum 50 line items allowed."),
  })
  .refine((data) => data.due_date >= data.issue_date, {
    message: "Due date cannot be earlier than the issue date.",
    path: ["due_date"],
  })
  .refine(
    (data) => {
      const subtotal = roundCurrency(
        data.items.reduce((sum, item) => sum + item.quantity * item.rate, 0)
      );
      return roundCurrency(data.discount) <= subtotal;
    },
    {
      message: "Discount cannot exceed the subtotal.",
      path: ["discount"],
    }
  );

export type InvoicePayload = z.infer<typeof invoicePayloadSchema>;
