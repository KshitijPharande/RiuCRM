import { z } from "zod";

function emptyToNull(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const horizonSettingsSchema = z.object({
  ai_memory: z
    .string()
    .max(3000, "Workflow memory must be 3,000 characters or fewer.")
    .nullable(),
  ai_love_notes: z
    .string()
    .max(2000, "Personal notes must be 2,000 characters or fewer.")
    .nullable(),
});

export function parseHorizonSettingsFormData(formData: FormData) {
  return horizonSettingsSchema.safeParse({
    ai_memory: emptyToNull(formData.get("ai_memory")),
    ai_love_notes: emptyToNull(formData.get("ai_love_notes")),
  });
}
