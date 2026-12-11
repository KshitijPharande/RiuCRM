import Link from "next/link";
import { FileText, History, Plus } from "lucide-react";
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatINR } from "@/lib/format";
import { getPaymentMethodLabel } from "@/lib/invoice-config";
import type { DisplayInvoiceStatus, Payment } from "@/types/database";

export type ClientInvoiceRow = {
  id: string;
  number: string;
  stored_status: "draft" | "sent" | "partially_paid" | "paid";
  display_status: DisplayInvoiceStatus;
  period_label: string | null;
  due_date: string;
  total: number;
  balance: number;
};

type ClientInvoicesSectionProps = {
  clientId: string;
  clientName: string;
  invoices: ClientInvoiceRow[];
  payments: (Payment & { invoice_number: string })[];
};

export function ClientInvoicesSection({
  clientId,
  clientName,
  invoices,
  payments,
}: ClientInvoicesSectionProps) {
  const totalReceived = payments.reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Invoices for this client */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-primary" />
              <CardTitle className="text-base">Invoices</CardTitle>
              <Badge variant="secondary">{invoices.length}</Badge>
            </div>
            <CardDescription>
              Retainer and custom invoices for {clientName}.
            </CardDescription>
          </div>
          <Link
            href={`/money/new?client=${clientId}`}
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "h-10 gap-1.5",
            })}
          >
            <Plus className="size-4" />
            <span>New</span>
          </Link>
        </CardHeader>

        <CardContent>
          {invoices.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              No invoices yet for {clientName}.
            </div>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border">
              {invoices.map((inv) => {
                const displayNumber =
                  inv.stored_status === "draft" ? "Draft" : inv.number;

                return (
                  <Link
                    key={inv.id}
                    href={`/money/${inv.id}`}
                    className="flex items-center justify-between gap-3 p-3 transition-colors hover:bg-muted/40"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold">
                          {displayNumber}
                        </span>
                        <InvoiceStatusBadge status={inv.display_status} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {[
                          inv.period_label,
                          `Due ${formatDateDDMMYYYY(inv.due_date) ?? inv.due_date}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums">
                        {formatINR(inv.total)}
                      </p>
                      {inv.stored_status !== "draft" && inv.balance > 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Bal {formatINR(inv.balance)}
                        </p>
                      ) : null}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment history for this client */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="size-4 text-primary" />
              <CardTitle className="text-base">Payment history</CardTitle>
              <Badge variant="secondary">{payments.length}</Badge>
            </div>
            {totalReceived > 0 ? (
              <span className="text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatINR(totalReceived)}
              </span>
            ) : null}
          </div>
          <CardDescription>
            Payments received from {clientName}.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {payments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              No payments recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 p-3 text-sm"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {formatDateDDMMYYYY(p.paid_on)}
                      </span>
                      <Link
                        href={`/money/${p.invoice_id}`}
                        className="font-mono text-xs font-semibold hover:text-primary hover:underline"
                      >
                        {p.invoice_number}
                      </Link>
                      <Badge variant="outline" className="text-[11px]">
                        {getPaymentMethodLabel(p.method)}
                      </Badge>
                    </div>
                    {p.note ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {p.note}
                      </p>
                    ) : null}
                  </div>

                  <span className="shrink-0 font-semibold tabular-nums">
                    {formatINR(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
