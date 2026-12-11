import { z } from "zod";

function emptyToNull(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const optionalUrlSchema = z
  .string()
  .nullable()
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Enter a valid URL starting with http:// or https://." }
  );

const optionalEmailSchema = z
  .string()
  .nullable()
  .refine(
    (val) => {
      if (!val) return true;
      return z.string().email().safeParse(val).success;
    },
    { message: "Enter a valid email address." }
  );

const optionalUpiSchema = z
  .string()
  .nullable()
  .refine(
    (val) => {
      if (!val) return true;
      return /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/.test(val);
    },
    { message: "Enter a valid UPI ID (e.g. name@okaxis)." }
  );

export const businessProfileSchema = z.object({
  business_name: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters.")
    .max(120, "Business name is too long."),
  owner_name: z.string().max(100, "Owner name is too long.").nullable(),
  logo_url: optionalUrlSchema,
  phone: z
    .string()
    .max(25, "Phone number is too long.")
    .refine((val) => !val || /^[+\d\s()-]{6,25}$/.test(val), {
      message: "Enter a valid phone number.",
    })
    .nullable(),
  email: optionalEmailSchema,
  address: z.string().max(500, "Address is too long.").nullable(),
  upi_id: optionalUpiSchema,
  bank_details: z.string().max(1000, "Bank details are too long.").nullable(),
  invoice_prefix: z
    .string()
    .trim()
    .transform((val) => (val.length > 0 ? val.toUpperCase() : "INV"))
    .refine((val) => /^[A-Z0-9-]{1,10}$/.test(val), {
      message: "Use 1–10 letters, numbers, or hyphens (e.g. INV).",
    }),
  default_due_days: z
    .number()
    .int("Enter a whole number of days.")
    .min(0, "Must be 0 or more days.")
    .max(90, "Must be 90 days or fewer."),
});

export function parseBusinessProfileFormData(formData: FormData) {
  const rawDueDays = formData.get("default_due_days");
  const dueDaysNum =
    typeof rawDueDays === "string" && rawDueDays.trim().length > 0
      ? Number(rawDueDays.trim())
      : 7;

  return businessProfileSchema.safeParse({
    business_name:
      typeof formData.get("business_name") === "string"
        ? formData.get("business_name")
        : "",
    owner_name: emptyToNull(formData.get("owner_name")),
    logo_url: emptyToNull(formData.get("logo_url")),
    phone: emptyToNull(formData.get("phone")),
    email: emptyToNull(formData.get("email")),
    address: emptyToNull(formData.get("address")),
    upi_id: emptyToNull(formData.get("upi_id")),
    bank_details: emptyToNull(formData.get("bank_details")),
    invoice_prefix:
      typeof formData.get("invoice_prefix") === "string"
        ? formData.get("invoice_prefix")
        : "INV",
    default_due_days: Number.isNaN(dueDaysNum) ? -1 : dueDaysNum,
  });
}
