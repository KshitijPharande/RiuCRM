import { z } from "zod";

export const reminderSettingsSchema = z.object({
  remind_overdue_items: z.boolean(),
  remind_due_today: z.boolean(),
  remind_stale_approvals: z.boolean(),
  remind_overdue_payments: z.boolean(),
  stale_approval_days: z
    .number({ message: "Enter a whole number of days." })
    .int("Enter a whole number of days.")
    .min(1, "Must be at least 1 day.")
    .max(30, "Must be 30 days or fewer."),
  payment_nudge_days: z
    .number({ message: "Enter a whole number of days." })
    .int("Enter a whole number of days.")
    .min(0, "Must be 0 or more days.")
    .max(60, "Must be 60 days or fewer."),
});

function parseBool(formData: FormData, name: string): boolean {
  return formData.get(name) === "true";
}

function parseIntField(formData: FormData, name: string, fallback: number): number {
  const raw = formData.get(name);
  if (typeof raw !== "string" || raw.trim().length === 0) return fallback;
  const num = Number(raw.trim());
  return Number.isNaN(num) ? -1 : num;
}

export function parseReminderSettingsFormData(formData: FormData) {
  return reminderSettingsSchema.safeParse({
    remind_overdue_items: parseBool(formData, "remind_overdue_items"),
    remind_due_today: parseBool(formData, "remind_due_today"),
    remind_stale_approvals: parseBool(formData, "remind_stale_approvals"),
    remind_overdue_payments: parseBool(formData, "remind_overdue_payments"),
    stale_approval_days: parseIntField(formData, "stale_approval_days", 3),
    payment_nudge_days: parseIntField(formData, "payment_nudge_days", 3),
  });
}
