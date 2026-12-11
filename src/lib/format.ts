const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(num)) return "—";
  return inrFormatter.format(num);
}

export function formatOrdinalDay(day: number | null | undefined): string {
  if (!day || day < 1 || day > 31) return "—";
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function normalizePhoneForWhatsApp(
  phone: string | null | undefined
): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return null;

  // Assume Indian (+91) for 10-digit numbers or 11-digit numbers starting with 0.
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export function formatWhatsAppUrl(
  phone: string | null | undefined,
  message?: string
): string | null {
  const digits = normalizePhoneForWhatsApp(phone);
  if (!digits) return null;
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function formatTelUrl(
  phone: string | null | undefined
): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned.length >= 7 ? `tel:${cleaned}` : null;
}

export function formatInstagramHandle(
  handle: string | null | undefined
): string | null {
  if (!handle) return null;
  const trimmed = handle.trim().replace(/^@+/, "");
  return trimmed ? `@${trimmed}` : null;
}

export function buildApprovalNudgeWhatsAppUrl(
  phone: string | null | undefined,
  contentTitle: string
): string | null {
  const message = `Hi! Just checking in on "${contentTitle}" that I sent over for approval. Let me know if it looks good or needs any tweaks!`;
  return formatWhatsAppUrl(phone, message);
}
