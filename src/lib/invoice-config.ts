import { formatINR, formatWhatsAppUrl } from "@/lib/format";
import type { DisplayInvoiceStatus, Enums } from "@/types/database";

export type PaymentMethod = Enums<"payment_method">;

export const PAYMENT_METHODS: readonly {
  value: PaymentMethod;
  label: string;
}[] = [
  { value: "upi", label: "UPI" },
  { value: "bank", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "other", label: "Other" },
] as const;

export function getPaymentMethodLabel(method: PaymentMethod): string {
  return (
    PAYMENT_METHODS.find((m) => m.value === method)?.label ?? "UPI"
  );
}

export type InvoiceStatusConfig = {
  value: DisplayInvoiceStatus;
  label: string;
  badgeClass: string;
};

export const INVOICE_DISPLAY_STATUSES: readonly InvoiceStatusConfig[] = [
  {
    value: "draft",
    label: "Draft",
    badgeClass:
      "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200",
  },
  {
    value: "sent",
    label: "Sent",
    badgeClass:
      "border-sky-300 bg-sky-100 text-sky-800 dark:border-sky-800 dark:bg-sky-950/70 dark:text-sky-200",
  },
  {
    value: "partially_paid",
    label: "Partially paid",
    badgeClass:
      "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-200",
  },
  {
    value: "paid",
    label: "Paid",
    badgeClass:
      "border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200",
  },
  {
    value: "overdue",
    label: "Overdue",
    badgeClass:
      "border-red-300 bg-red-100 text-red-800 dark:border-red-800 dark:bg-red-950/70 dark:text-red-200",
  },
] as const;

export function getInvoiceStatusConfig(
  status: DisplayInvoiceStatus | null | undefined
): InvoiceStatusConfig {
  return (
    INVOICE_DISPLAY_STATUSES.find((item) => item.value === status) ??
    INVOICE_DISPLAY_STATUSES[0]
  );
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeInvoiceTotals(
  items: ReadonlyArray<{ quantity: number; rate: number }>,
  discount: number
): { subtotal: number; discount: number; total: number } {
  const subtotal = roundCurrency(
    items.reduce((sum, item) => {
      const q = Number.isFinite(item.quantity) ? item.quantity : 0;
      const r = Number.isFinite(item.rate) ? item.rate : 0;
      return sum + q * r;
    }, 0)
  );
  const safeDiscount = roundCurrency(
    Number.isFinite(discount) ? Math.max(0, discount) : 0
  );
  const total = roundCurrency(Math.max(0, subtotal - safeDiscount));
  return { subtotal, discount: safeDiscount, total };
}

export function generateDraftInvoiceNumber(): string {
  const timePart = Date.now().toString(36).toUpperCase();
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `DRAFT-${timePart}-${randPart}`;
}

export function formatCurrentISTPeriodLabel(): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export function buildUpiPaymentUri({
  upiId,
  payeeName,
  amount,
  invoiceNumber,
}: {
  upiId: string;
  payeeName: string;
  amount: number;
  invoiceNumber: string;
}): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.trim() || "Business",
    am: roundCurrency(amount).toFixed(2),
    cu: "INR",
    tn: `Invoice ${invoiceNumber}`,
  });
  return `upi://pay?${params.toString()}`;
}

export function buildInvoiceWhatsAppUrl({
  phone,
  invoiceNumber,
  total,
  businessName,
  isDraft,
}: {
  phone: string | null | undefined;
  invoiceNumber: string;
  total: number;
  businessName: string;
  isDraft?: boolean;
}): string | null {
  const label = isDraft ? "draft invoice" : `invoice ${invoiceNumber}`;
  const formattedTotal = formatINR(total);
  const message = `Hi! Sharing ${label} for ${formattedTotal} from ${businessName}. Please find the PDF attached. Let me know once the payment is done!`;
  return formatWhatsAppUrl(phone, message);
}

export function buildPaymentReminderWhatsAppUrl({
  phone,
  invoiceNumber,
  balance,
  businessName,
}: {
  phone: string | null | undefined;
  invoiceNumber: string;
  balance: number;
  businessName: string;
}): string | null {
  const formattedBalance = formatINR(balance);
  const message = `Hi! Gentle reminder regarding invoice ${invoiceNumber} from ${businessName} — the remaining balance is ${formattedBalance}. Let me know if you need the PDF or UPI details resent!`;
  return formatWhatsAppUrl(phone, message);
}

/**
 * PDF-safe INR formatter using "Rs." because standard PDF Helvetica lacks the ₹ glyph.
 */
export function formatINRForPdf(amount: number): string {
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(roundCurrency(amount));
  return `Rs. ${formatted}`;
}
