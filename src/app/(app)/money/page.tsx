import { Suspense } from "react";
import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import {
  InvoicesListView,
  type ClientPaymentHistoryRow,
  type InvoiceListRow,
  type MoneyOverviewStats,
} from "@/components/invoices/invoices-list-view";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUserAndProfile } from "@/lib/queries/session";
import MoneyLoading from "./loading";

export const metadata: Metadata = {
  title: "Money — RiuCRM",
};

async function MoneyContent() {
  const { supabase, user, profile } = await getUserAndProfile();

  const [
    { data: overviewRow, error: overviewError },
    { data: summaries, error: summaryError },
    { data: clients, error: clientsError },
    { data: payments, error: paymentsError },
  ] = await Promise.all([
    supabase.from("money_overview").select("*").maybeSingle(),
    supabase
      .from("invoice_summary")
      .select("*")
      .eq("user_id", user.id)
      .order("issue_date", { ascending: false })
      .order("due_date", { ascending: false }),
    supabase
      .from("clients")
      .select("id, name, color, phone")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    supabase
      .from("payments")
      .select("*")
      .eq("user_id", user.id)
      .order("paid_on", { ascending: false }),
  ]);

  const firstError =
    overviewError ?? summaryError ?? clientsError ?? paymentsError;
  if (firstError) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle>Could not load Money</CardTitle>
          <CardDescription>{firstError.message}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const clientMap = new Map<
    string,
    { name: string; color: string; phone: string | null }
  >();
  for (const c of clients ?? []) {
    clientMap.set(c.id, { name: c.name, color: c.color, phone: c.phone });
  }

  const invoiceMap = new Map<
    string,
    { number: string; client_id: string }
  >();
  const invoiceRows: InvoiceListRow[] = [];

  for (const row of summaries ?? []) {
    if (!row.id || !row.client_id || !row.number || !row.due_date) continue;
    invoiceMap.set(row.id, { number: row.number, client_id: row.client_id });
    const client = clientMap.get(row.client_id);
    invoiceRows.push({
      id: row.id,
      client_id: row.client_id,
      client_name: client?.name ?? "Unknown client",
      client_color: client?.color ?? "#6366f1",
      client_phone: client?.phone ?? null,
      number: row.number,
      stored_status: row.stored_status ?? "draft",
      display_status: row.display_status ?? "draft",
      period_label: row.period_label,
      total: Number(row.total ?? 0),
      paid: Number(row.paid ?? 0),
      balance: Number(row.balance ?? 0),
      days_overdue: Number(row.days_overdue ?? 0),
      due_date: row.due_date,
    });
  }

  const paymentRows: ClientPaymentHistoryRow[] = [];
  for (const p of payments ?? []) {
    const inv = invoiceMap.get(p.invoice_id);
    if (!inv) continue;
    const client = clientMap.get(inv.client_id);
    paymentRows.push({
      id: p.id,
      invoice_id: p.invoice_id,
      invoice_number: inv.number,
      client_id: inv.client_id,
      client_name: client?.name ?? "Unknown client",
      client_color: client?.color ?? "#6366f1",
      amount: Number(p.amount),
      paid_on: p.paid_on,
      method: p.method,
      note: p.note,
    });
  }

  const overview: MoneyOverviewStats = {
    receivedThisMonth: Number(overviewRow?.received_this_month ?? 0),
    pending: Number(overviewRow?.pending ?? 0),
    overdue: Number(overviewRow?.overdue ?? 0),
    expectedMonthlyRetainers: Number(
      overviewRow?.expected_monthly_retainers ?? 0
    ),
  };

  return (
    <InvoicesListView
      businessName={profile?.business_name ?? "RiuCRM"}
      overview={overview}
      invoices={invoiceRows}
      payments={paymentRows}
      clients={(clients ?? []).map((c) => ({ id: c.id, name: c.name }))}
    />
  );
}

export default function MoneyPage() {
  return (
    <Suspense fallback={<MoneyLoading />}>
      <MoneyContent />
    </Suspense>
  );
}
