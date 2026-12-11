import { getInvoiceStatusConfig } from "@/lib/invoice-config";
import { cn } from "@/lib/utils";
import type { DisplayInvoiceStatus } from "@/types/database";

export function InvoiceStatusBadge({
  status,
  className,
}: {
  status: DisplayInvoiceStatus | null | undefined;
  className?: string;
}) {
  const config = getInvoiceStatusConfig(status);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        config.badgeClass,
        className
      )}
    >
      {config.label}
    </span>
  );
}
