import "server-only";

export const PRIMARY_USER_EMAIL = "riaindalkar@gmail.com";
const SECRET_ADMIN_EMAIL = "pharandekshitij@gmail.com";

export function normalizeAuthEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function isAllowedEmail(email: string | null | undefined): boolean {
  const normalized = normalizeAuthEmail(email);
  return (
    normalized === PRIMARY_USER_EMAIL || normalized === SECRET_ADMIN_EMAIL
  );
}

export function isSecretAdminEmail(email: string | null | undefined): boolean {
  return normalizeAuthEmail(email) === SECRET_ADMIN_EMAIL;
}
