import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { AlertTriangle } from "lucide-react";
import { InvoiceDetailView } from "@/components/invoices/invoice-detail-view";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUserAndProfile } from "@/lib/queries/session";
import InvoiceDetailLoading from "./loading";

export const metadata: Metadata = {
  title: "Invoice — RiuCRM",
};

const uuidSchema = z.string().uuid();

async function InvoiceDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    notFound();
  }

  const { supabase, user, profile } = await getUserAndProfile();
  if (!profile) {
    redirect("/onboarding");
  }

  const [
    { data: summary, error: summaryError },
    { data: invoiceRow, error: invoiceError },
    { data: items, error: itemsError },
    { data: payments, error: paymentsError },
  ] = await Promise.all([
    supabase
      .from("invoice_summary")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("invoices")
      .select("id, notes, client_id")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("invoice_items")
      .select("*")
      .eq("invoice_id", id)
      .eq("user_id", user.id),
    supabase
      .from("payments")
      .select("*")
      .eq("invoice_id", id)
      .eq("user_id", user.id)
      .order("paid_on", { ascending: false }),
  ]);

  const firstError =
    summaryError ?? invoiceError ?? itemsError ?? paymentsError;
  if (firstError) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle>Could not load invoice</CardTitle>
          <CardDescription>{firstError.message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/money" className={buttonVariants({ variant: "outline" })}>
            Back to Money
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (!summary || !invoiceRow || !summary.id || !summary.number) {
    notFound();
  }

  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("*")
    .eq("id", invoiceRow.client_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (clientError || !client) {
    notFound();
  }

  return (
    <InvoiceDetailView
      invoice={{
        id: summary.id,
        number: summary.number,
        issue_date: summary.issue_date ?? "",
        due_date: summary.due_date ?? "",
        period_label: summary.period_label,
        stored_status: summary.stored_status ?? "draft",
        display_status: summary.display_status ?? "draft",
        subtotal: Number(summary.subtotal ?? 0),
        discount: Number(summary.discount ?? 0),
        total: Number(summary.total ?? 0),
        paid: Number(summary.paid ?? 0),
        balance: Number(summary.balance ?? 0),
        notes: invoiceRow.notes,
        items: items ?? [],
        payments: payments ?? [],
        client,
        business: profile,
      }}
    />
  );
}

export default function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<InvoiceDetailLoading />}>
      <InvoiceDetailContent params={params} />
    </Suspense>
  );
}
