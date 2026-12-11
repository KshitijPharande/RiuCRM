import { z } from "zod";

export const CLIENT_PRESET_COLORS = [
  { label: "Indigo", hex: "#6366f1" },
  { label: "Rose", hex: "#f43f5e" },
  { label: "Amber", hex: "#f59e0b" },
  { label: "Emerald", hex: "#10b981" },
  { label: "Sky", hex: "#0ea5e9" },
  { label: "Violet", hex: "#8b5cf6" },
  { label: "Orange", hex: "#f97316" },
  { label: "Teal", hex: "#14b8a6" },
  { label: "Pink", hex: "#ec4899" },
  { label: "Slate", hex: "#64748b" },
] as const;

function emptyToNull(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const optionalHttpUrl = z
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
    { message: "Enter a valid link starting with http:// or https://." }
  );

export const clientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Client name must be at least 2 characters.")
    .max(120, "Client name is too long."),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid colour."),
  instagram_handle: z
    .string()
    .nullable()
    .transform((val) => {
      if (!val) return null;
      const cleaned = val.trim().replace(/^@+/, "");
      return cleaned.length > 0 ? `@${cleaned}` : null;
    })
    .refine(
      (val) => !val || /^@[a-zA-Z0-9._]{1,30}$/.test(val),
      {
        message:
          "Instagram handle can only use letters, numbers, dots, and underscores.",
      }
    ),
  phone: z
    .string()
    .nullable()
    .refine(
      (val) => {
        if (!val) return true;
        if (!/^[+\d\s()-]{7,25}$/.test(val)) return false;
        const digits = val.replace(/\D/g, "");
        return digits.length >= 7 && digits.length <= 15;
      },
      { message: "Enter a valid phone number (7–15 digits)." }
    ),
  drive_link: optionalHttpUrl,
  canva_link: optionalHttpUrl,
  notes: z.string().max(2000, "Notes are too long.").nullable(),
  retainer_amount: z
    .union([z.number(), z.null()])
    .refine(
      (val) => val === null || (Number.isFinite(val) && val >= 0 && val <= 999999999),
      { message: "Monthly retainer must be 0 or higher." }
    ),
  billing_day: z
    .union([z.number().int().min(1).max(28), z.null()])
    .refine((val) => val === null || (val >= 1 && val <= 28), {
      message: "Billing day must be between 1 and 28.",
    }),
  deliverables: z.string().max(500, "Deliverables text is too long.").nullable(),
});

export function parseClientFormData(formData: FormData) {
  const rawRetainer = emptyToNull(formData.get("retainer_amount"));
  const rawBillingDay = emptyToNull(formData.get("billing_day"));

  const retainerValue =
    rawRetainer === null ? null : Number(rawRetainer.replace(/,/g, ""));
  const billingDayValue =
    rawBillingDay === null ? null : Number(rawBillingDay);

  return clientSchema.safeParse({
    name: typeof formData.get("name") === "string" ? formData.get("name") : "",
    color:
      typeof formData.get("color") === "string" && formData.get("color")
        ? formData.get("color")
        : CLIENT_PRESET_COLORS[0].hex,
    instagram_handle: emptyToNull(formData.get("instagram_handle")),
    phone: emptyToNull(formData.get("phone")),
    drive_link: emptyToNull(formData.get("drive_link")),
    canva_link: emptyToNull(formData.get("canva_link")),
    notes: emptyToNull(formData.get("notes")),
    retainer_amount: Number.isNaN(retainerValue) ? -1 : retainerValue,
    billing_day: Number.isNaN(billingDayValue) ? -1 : billingDayValue,
    deliverables: emptyToNull(formData.get("deliverables")),
  });
}
