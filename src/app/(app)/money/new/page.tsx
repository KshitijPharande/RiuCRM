import { Suspense } from "react";
import type { Metadata } from "next";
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
import NewInvoiceLoading from "./loading";

export const metadata: Metadata = {
  title: "New Invoice — RiuCRM",
};

async function NewInvoiceContent({
  searchParams,
}: {
  searchParams: Promise<{ client?: string }>;
}) {
  const { client: defaultClientId } = await searchParams;
  const { supabase, user, profile } = await getUserAndProfile();

  const { data: clients, error } = await supabase
    .from("clients")
    .select("id, name, color, retainer_amount, billing_day")
    .eq("user_id", user.id)
    .eq("archived", false)
    .order("name", { ascending: true });

  if (error) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle>Could not load clients</CardTitle>
          <CardDescription>{error.message}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <InvoiceForm
      mode="create"
      clients={clients ?? []}
      defaultDueDays={profile?.default_due_days ?? 7}
      todayIST={getTodayISTDateString(0)}
      currentPeriodLabel={formatCurrentISTPeriodLabel()}
      defaultClientId={defaultClientId}
    />
  );
}

export default function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ client?: string }>;
}) {
  return (
    <Suspense fallback={<NewInvoiceLoading />}>
      <NewInvoiceContent searchParams={searchParams} />
    </Suspense>
  );
}
