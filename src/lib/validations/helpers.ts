import type { z } from "zod";

export type ActionState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  successMessage?: string;
};

export function collectFieldErrors(
  issues: z.ZodIssue[]
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
}
