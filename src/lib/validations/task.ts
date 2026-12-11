import { z } from "zod";

function emptyToNull(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a task title.")
    .max(200, "Task title is too long."),
  client_id: z
    .string()
    .nullable()
    .refine((val) => !val || z.string().uuid().safeParse(val).success, {
      message: "Pick a valid client.",
    }),
  due_date: z
    .string()
    .nullable()
    .refine((val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), {
      message: "Enter a valid due date.",
    }),
});

export function parseTaskFormData(formData: FormData) {
  return taskSchema.safeParse({
    title:
      typeof formData.get("title") === "string" ? formData.get("title") : "",
    client_id: emptyToNull(formData.get("client_id")),
    due_date: emptyToNull(formData.get("due_date")),
  });
}
