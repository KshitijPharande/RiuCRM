"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ExternalLink,
  FileText,
  History,
  MessageCircle,
  Plus,
} from "lucide-react";
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatINR } from "@/lib/format";
import {
  INVOICE_DISPLAY_STATUSES,
  buildPaymentReminderWhatsAppUrl,
  getPaymentMethodLabel,
  type PaymentMethod,
} from "@/lib/invoice-config";
import { cn } from "@/lib/utils";
import type { DisplayInvoiceStatus } from "@/types/database";

export type InvoiceListRow = {
  id: string;
  client_id: string;
  client_name: string;
  client_color: string;
  client_phone: string | null;
  number: string;
  stored_status: "draft" | "sent" | "partially_paid" | "paid";
  display_status: DisplayInvoiceStatus;
  period_label: string | null;
  total: number;
  paid: number;
  balance: number;
  days_overdue: number;
  due_date: string;
};

export type MoneyOverviewStats = {
  receivedThisMonth: number;
  pending: number;
  overdue: number;
  expectedMonthlyRetainers: number;
};

export type ClientPaymentHistoryRow = {
  id: string;
  invoice_id: string;
  invoice_number: string;
  client_id: string;
  client_name: string;
  client_color: string;
  amount: number;
  paid_on: string;
  method: PaymentMethod;
  note: string | null;
};

type InvoicesListViewProps = {
  businessName: string;
  overview: MoneyOverviewStats;
  invoices: InvoiceListRow[];
  payments: ClientPaymentHistoryRow[];
  clients: { id: string; name: string }[];
};

export function InvoicesListView({
  businessName,
  overview,
  invoices,
  payments,
  clients,
}: InvoicesListViewProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | DisplayInvoiceStatus>(
    "all"
  );
  const [clientFilter, setClientFilter] = useState<string>("all");

  const unpaidSorted = useMemo(() => {
    return invoices
      .filter(
        (inv) =>
          inv.display_status === "overdue" ||
          inv.display_status === "sent" ||
          inv.display_status === "partially_paid"
      )
      .sort((a, b) => {
        if (b.days_overdue !== a.days_overdue) {
          return b.days_overdue - a.days_overdue;
        }
        return a.due_date.localeCompare(b.due_date);
      });
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (statusFilter !== "all" && inv.display_status !== statusFilter) {
        return false;
      }
      if (clientFilter !== "all" && inv.client_id !== clientFilter) {
        return false;
      }
      return true;
    });
  }, [invoices, statusFilter, clientFilter]);

  const paymentsByClient = useMemo(() => {
    const groups = new Map<
      string,
      {
        clientId: string;
        clientName: string;
        clientColor: string;
        totalReceived: number;
        rows: ClientPaymentHistoryRow[];
      }
    >();

    for (const p of payments) {
      let existing = groups.get(p.client_id);
      if (!existing) {
        existing = {
          clientId: p.client_id,
          clientName: p.client_name,
          clientColor: p.client_color,
          totalReceived: 0,
          rows: [],
        };
        groups.set(p.client_id, existing);
      }
      existing.totalReceived += p.amount;
      existing.rows.push(p);
    }

    return Array.from(groups.values()).sort((a, b) =>
      a.clientName.localeCompare(b.clientName)
    );
  }, [payments]);

  const hasFilters = statusFilter !== "all" || clientFilter !== "all";

  const retainerPct =
    overview.expectedMonthlyRetainers > 0
      ? Math.min(
          100,
          Math.round(
            (overview.receivedThisMonth / overview.expectedMonthlyRetainers) *
              100
          )
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Money
            </h1>
            <Badge variant="secondary">{invoices.length} invoices</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Track monthly retainers, unpaid balances, and client payments in ₹
            INR.
          </p>
        </div>

        <Link
          href="/money/new"
          className={buttonVariants({ className: "h-11 gap-2" })}
        >
          <Plus className="size-4" />
          <span>Create invoice</span>
        </Link>
      </div>

      {/* Overview Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Received this month
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatINR(overview.receivedThisMonth)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Pending
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
              {formatINR(overview.pending)}
            </p>
          </CardContent>
        </Card>

        <Card
          className={cn(
            overview.overdue > 0 && "border-destructive/40 bg-destructive/5"
          )}
        >
          <CardContent className="p-4">
            <p
              className={cn(
                "text-xs font-medium uppercase tracking-wider",
                overview.overdue > 0
                  ? "text-destructive"
                  : "text-muted-foreground"
              )}
            >
              Overdue
            </p>
            <p
              className={cn(
                "mt-1.5 text-2xl font-bold tabular-nums",
                overview.overdue > 0 ? "text-destructive" : "text-foreground"
              )}
            >
              {formatINR(overview.overdue)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Monthly retainer goal
            </p>
            <p className="mt-1.5 text-lg font-bold tabular-nums text-foreground">
              {formatINR(overview.receivedThisMonth)}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / {formatINR(overview.expectedMonthlyRetainers)}
              </span>
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${retainerPct}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Unpaid Invoices (sorted by most overdue) */}
      {unpaidSorted.length > 0 ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertCircle className="size-4 text-primary" />
              <CardTitle className="text-base">Unpaid invoices</CardTitle>
              <Badge variant="secondary">{unpaidSorted.length}</Badge>
            </div>
            <CardDescription>
              Sorted by most overdue first. Tap an invoice to record a payment.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border rounded-xl border border-border p-0">
            {unpaidSorted.map((inv) => {
              const remindUrl = buildPaymentReminderWhatsAppUrl({
                phone: inv.client_phone,
                invoiceNumber: inv.number,
                balance: inv.balance,
                businessName,
              });

              return (
                <div
                  key={inv.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <Link
                    href={`/money/${inv.id}`}
                    className="min-w-0 flex-1 space-y-1 focus-visible:outline-none"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-foreground hover:text-primary">
                        {inv.number}
                      </span>
                      <InvoiceStatusBadge status={inv.display_status} />
                      {inv.days_overdue > 0 ? (
                        <Badge variant="destructive">
                          {inv.days_overdue}d overdue
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: inv.client_color }}
                          aria-hidden="true"
                        />
                        {inv.client_name}
                      </span>
                      <span>·</span>
                      <span>
                        Due {formatDateDDMMYYYY(inv.due_date) ?? inv.due_date}
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-foreground">
                        Balance {formatINR(inv.balance)}
                      </span>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2">
                    {remindUrl ? (
                      <a
                        href={remindUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "h-10 gap-1.5"
                        )}
                      >
                        <MessageCircle className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Remind on WhatsApp</span>
                        <ExternalLink className="size-3 text-muted-foreground" />
                      </a>
                    ) : null}
                    <Link
                      href={`/money/${inv.id}`}
                      className={cn(
                        buttonVariants({ variant: "secondary", size: "sm" }),
                        "h-10"
                      )}
                    >
                      Open
                    </Link>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {/* All Invoices Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">All invoices</h2>
        </div>

        {invoices.length > 0 ? (
          <div className="grid gap-3 sm:max-w-lg sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="invoice-status-filter"
                className="text-xs font-medium text-muted-foreground"
              >
                Status
              </label>
              <select
                id="invoice-status-filter"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | DisplayInvoiceStatus)
                }
                className="flex h-11 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              >
                <option value="all">All statuses</option>
                {INVOICE_DISPLAY_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="invoice-client-filter"
                className="text-xs font-medium text-muted-foreground"
              >
                Client
              </label>
              <select
                id="invoice-client-filter"
                value={clientFilter}
                onChange={(e) => setClientFilter(e.target.value)}
                className="flex h-11 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              >
                <option value="all">All clients</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}

        {invoices.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <FileText className="size-5" />
              </div>
              <p className="text-base font-medium">No invoices yet</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                Create your first invoice—clients with a monthly retainer will
                prefill automatically.
              </p>
              <Link
                href="/money/new"
                className={buttonVariants({ className: "mt-1 h-11 gap-2" })}
              >
                <Plus className="size-4" />
                <span>Create your first invoice</span>
              </Link>
            </CardContent>
          </Card>
        ) : filteredInvoices.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <p className="text-base font-medium">No matching invoices</p>
              <p className="text-sm text-muted-foreground">
                Try changing the status or client filter.
              </p>
              {hasFilters ? (
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={() => {
                    setStatusFilter("all");
                    setClientFilter("all");
                  }}
                >
                  Reset filters
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {filteredInvoices.map((inv) => {
              const displayNumber =
                inv.stored_status === "draft" ? "Draft" : inv.number;
              const dueLabel = formatDateDDMMYYYY(inv.due_date) ?? inv.due_date;

              return (
                <Link
                  key={inv.id}
                  href={`/money/${inv.id}`}
                  className="flex flex-col gap-2.5 p-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-foreground">
                        {displayNumber}
                      </span>
                      <InvoiceStatusBadge status={inv.display_status} />
                      {inv.days_overdue > 0 ? (
                        <span className="text-xs font-medium text-destructive">
                          {inv.days_overdue}d overdue
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: inv.client_color }}
                          aria-hidden="true"
                        />
                        {inv.client_name}
                      </span>
                      {inv.period_label ? (
                        <>
                          <span>·</span>
                          <span>{inv.period_label}</span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
                    <div className="text-right">
                      <span className="text-base font-semibold text-foreground tabular-nums">
                        {formatINR(inv.total)}
                      </span>
                      {inv.stored_status !== "draft" &&
                      inv.paid > 0 &&
                      inv.balance > 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Bal {formatINR(inv.balance)}
                        </p>
                      ) : null}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      Due {dueLabel}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Per-client Payment History */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <History className="size-4 text-primary" />
            <CardTitle className="text-base">
              Per-client payment history
            </CardTitle>
          </div>
          <CardDescription>
            Payments recorded across all invoices, grouped by client.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {paymentsByClient.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              No payments recorded yet. Open an invoice to record a payment.
            </p>
          ) : (
            <div className="space-y-4">
              {paymentsByClient.map((group) => (
                <div
                  key={group.clientId}
                  className="rounded-xl border border-border p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                    <Link
                      href={`/clients/${group.clientId}`}
                      className="flex items-center gap-2 text-sm font-semibold hover:text-primary"
                    >
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: group.clientColor }}
                        aria-hidden="true"
                      />
                      <span>{group.clientName}</span>
                    </Link>
                    <span className="text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      Total {formatINR(group.totalReceived)}
                    </span>
                  </div>

                  <div className="divide-y divide-border pt-1">
                    {group.rows.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                      >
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
                          {p.note ? (
                            <span className="text-xs text-muted-foreground">
                              {p.note}
                            </span>
                          ) : null}
                        </div>
                        <span className="font-medium tabular-nums">
                          {formatINR(p.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
