import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { AlertTriangle } from "lucide-react";
import { InvoiceForm } from "@/components/invoices/invoice-form";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getTodayISTDateString } from "@/lib/date";
import { formatCurrentISTPeriodLabel } from "@/lib/invoice-config";
import { getUserAndProfile } from "@/lib/queries/session";
import NewInvoiceLoading from "../../new/loading";

export const metadata: Metadata = {
  title: "Edit Draft Invoice — RiuCRM",
};

const uuidSchema = z.string().uuid();

async function EditInvoiceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    notFound();
  }

  const { supabase, user, profile } = await getUserAndProfile();

  const [
    { data: invoice, error: invoiceError },
    { data: items, error: itemsError },
    { data: clients, error: clientsError },
  ] = await Promise.all([
    supabase
      .from("invoices")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("invoice_items")
      .select("*")
      .eq("invoice_id", id)
      .eq("user_id", user.id),
    supabase
      .from("clients")
      .select("id, name, color, retainer_amount, billing_day")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
  ]);

  const firstError = invoiceError ?? itemsError ?? clientsError;
  if (firstError) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle>Could not load draft invoice</CardTitle>
          <CardDescription>{firstError.message}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (!invoice) {
    notFound();
  }

  if (invoice.status !== "draft") {
    redirect(`/money/${id}`);
  }

  return (
    <InvoiceForm
      mode="edit"
      clients={clients ?? []}
      defaultDueDays={profile?.default_due_days ?? 7}
      todayIST={getTodayISTDateString(0)}
      currentPeriodLabel={formatCurrentISTPeriodLabel()}
      initialInvoice={{
        id: invoice.id,
        client_id: invoice.client_id,
        issue_date: invoice.issue_date,
        due_date: invoice.due_date,
        period_label: invoice.period_label,
        discount: Number(invoice.discount),
        notes: invoice.notes,
        items: (items ?? []).map((item) => ({
          description: item.description,
          quantity: Number(item.quantity),
          rate: Number(item.rate),
        })),
      }}
    />
  );
}

export default function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<NewInvoiceLoading />}>
      <EditInvoiceContent params={params} />
    </Suspense>
  );
}
