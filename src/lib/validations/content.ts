import { z } from "zod";
import { CONTENT_STATUSES, CONTENT_TYPES } from "@/lib/content-config";

const contentTypeValues = CONTENT_TYPES.map((t) => t.value) as [
  (typeof CONTENT_TYPES)[number]["value"],
  ...(typeof CONTENT_TYPES)[number]["value"][],
];

const contentStatusValues = CONTENT_STATUSES.map((s) => s.value) as [
  (typeof CONTENT_STATUSES)[number]["value"],
  ...(typeof CONTENT_STATUSES)[number]["value"][],
];

function emptyToNull(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

const optionalDateSchema = z
  .string()
  .nullable()
  .refine((val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), {
    message: "Enter a valid date.",
  });

const optionalAssetUrlSchema = z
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
    { message: "Enter a valid Drive or Canva URL (http:// or https://)." }
  );

export const contentItemSchema = z.object({
  client_id: z.string().uuid("Pick a client."),
  title: z
    .string()
    .trim()
    .min(1, "Enter a content title.")
    .max(200, "Title is too long."),
  type: z.enum(contentTypeValues, { message: "Pick a content type." }),
  status: z.enum(contentStatusValues, { message: "Pick a status." }),
  due_date: optionalDateSchema,
  post_date: optionalDateSchema,
  caption: z.string().max(4000, "Caption is too long.").nullable(),
  asset_link: optionalAssetUrlSchema,
  approval_sent_date: optionalDateSchema,
});

export function parseContentItemFormData(formData: FormData) {
  return contentItemSchema.safeParse({
    client_id:
      typeof formData.get("client_id") === "string"
        ? formData.get("client_id")
        : "",
    title:
      typeof formData.get("title") === "string" ? formData.get("title") : "",
    type:
      typeof formData.get("type") === "string" ? formData.get("type") : "post",
    status:
      typeof formData.get("status") === "string" && formData.get("status")
        ? formData.get("status")
        : "idea",
    due_date: emptyToNull(formData.get("due_date")),
    post_date: emptyToNull(formData.get("post_date")),
    caption: emptyToNull(formData.get("caption")),
    asset_link: emptyToNull(formData.get("asset_link")),
    approval_sent_date: emptyToNull(formData.get("approval_sent_date")),
  });
}
