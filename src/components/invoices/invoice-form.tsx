"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import {
  createInvoiceAction,
  updateInvoiceAction,
} from "@/app/actions/invoices";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addDaysYmd } from "@/lib/date";
import { formatINR } from "@/lib/format";
import { computeInvoiceTotals } from "@/lib/invoice-config";

export type InvoiceClientOption = {
  id: string;
  name: string;
  color: string;
  retainer_amount: number | null;
  billing_day: number | null;
};

type LineItemDraft = {
  key: string;
  description: string;
  quantity: string;
  rate: string;
};

export type EditableInvoiceData = {
  id: string;
  client_id: string;
  issue_date: string;
  due_date: string;
  period_label: string | null;
  discount: number;
  notes: string | null;
  items: {
    description: string;
    quantity: number;
    rate: number;
  }[];
};

type InvoiceFormProps = {
  mode: "create" | "edit";
  clients: InvoiceClientOption[];
  defaultDueDays: number;
  todayIST: string;
  currentPeriodLabel: string;
  defaultClientId?: string;
  initialInvoice?: EditableInvoiceData;
};

function makeKey() {
  return Math.random().toString(36).slice(2, 10);
}

function buildInitialLineItems(
  mode: "create" | "edit",
  clients: InvoiceClientOption[],
  initialClientId: string,
  currentPeriodLabel: string,
  initialInvoice?: EditableInvoiceData
): LineItemDraft[] {
  if (mode === "edit" && initialInvoice && initialInvoice.items.length > 0) {
    return initialInvoice.items.map((item) => ({
      key: makeKey(),
      description: item.description,
      quantity: String(item.quantity),
      rate: String(item.rate),
    }));
  }

  const client = clients.find((c) => c.id === initialClientId);
  if (client && client.retainer_amount !== null) {
    return [
      {
        key: makeKey(),
        description: `Monthly Retainer — ${currentPeriodLabel}`,
        quantity: "1",
        rate: String(client.retainer_amount),
      },
    ];
  }

  return [
    {
      key: makeKey(),
      description: "",
      quantity: "1",
      rate: "",
    },
  ];
}

export function InvoiceForm({
  mode,
  clients,
  defaultDueDays,
  todayIST,
  currentPeriodLabel,
  defaultClientId,
  initialInvoice,
}: InvoiceFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const startingClientId =
    initialInvoice?.client_id ??
    (defaultClientId && clients.some((c) => c.id === defaultClientId)
      ? defaultClientId
      : clients[0]?.id ?? "");

  const [clientId, setClientId] = useState(startingClientId);
  const [issueDate, setIssueDate] = useState(
    initialInvoice?.issue_date ?? todayIST
  );
  const [dueDate, setDueDate] = useState(
    initialInvoice?.due_date ?? addDaysYmd(todayIST, defaultDueDays)
  );
  const [dueDateTouched, setDueDateTouched] = useState(mode === "edit");
  const [periodLabel, setPeriodLabel] = useState(
    initialInvoice?.period_label ?? currentPeriodLabel
  );
  const [discountStr, setDiscountStr] = useState(
    initialInvoice ? String(initialInvoice.discount) : "0"
  );
  const [notes, setNotes] = useState(initialInvoice?.notes ?? "");
  const [items, setItems] = useState<LineItemDraft[]>(() =>
    buildInitialLineItems(
      mode,
      clients,
      startingClientId,
      currentPeriodLabel,
      initialInvoice
    )
  );
  const [itemsTouched, setItemsTouched] = useState(mode === "edit");
  const [formError, setFormError] = useState<string | null>(null);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId),
    [clients, clientId]
  );

  const totals = useMemo(() => {
    const numericItems = items.map((item) => ({
      quantity: Number(item.quantity) || 0,
      rate: Number(item.rate) || 0,
    }));
    const discount = Number(discountStr) || 0;
    return computeInvoiceTotals(numericItems, discount);
  }, [items, discountStr]);

  const handleClientChange = (nextClientId: string) => {
    setClientId(nextClientId);
    if (mode === "create" && !itemsTouched) {
      const nextClient = clients.find((c) => c.id === nextClientId);
      if (nextClient && nextClient.retainer_amount !== null) {
        setItems([
          {
            key: makeKey(),
            description: `Monthly Retainer — ${periodLabel || currentPeriodLabel}`,
            quantity: "1",
            rate: String(nextClient.retainer_amount),
          },
        ]);
      } else {
        setItems([
          {
            key: makeKey(),
            description: "",
            quantity: "1",
            rate: "",
          },
        ]);
      }
    }
  };

  const handleIssueDateChange = (nextIssueDate: string) => {
    setIssueDate(nextIssueDate);
    if (!dueDateTouched && /^\d{4}-\d{2}-\d{2}$/.test(nextIssueDate)) {
      setDueDate(addDaysYmd(nextIssueDate, defaultDueDays));
    }
  };

  const updateItem = (
    key: string,
    field: "description" | "quantity" | "rate",
    value: string
  ) => {
    setItemsTouched(true);
    setItems((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row))
    );
  };

  const addLineItem = () => {
    setItemsTouched(true);
    setItems((prev) => [
      ...prev,
      { key: makeKey(), description: "", quantity: "1", rate: "" },
    ]);
  };

  const removeLineItem = (key: string) => {
    setItemsTouched(true);
    setItems((prev) =>
      prev.length > 1 ? prev.filter((row) => row.key !== key) : prev
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const payload = {
      client_id: clientId,
      issue_date: issueDate,
      due_date: dueDate,
      period_label: periodLabel.trim() || null,
      discount: Number(discountStr) || 0,
      notes: notes.trim() || null,
      items: items.map((row) => ({
        description: row.description.trim(),
        quantity: Number(row.quantity),
        rate: Number(row.rate),
      })),
    };

    startTransition(async () => {
      const res =
        mode === "edit" && initialInvoice
          ? await updateInvoiceAction(initialInvoice.id, payload)
          : await createInvoiceAction(payload);

      if (res.error || !res.invoiceId) {
        const msg = res.error ?? "Could not save invoice.";
        setFormError(msg);
        toast.error(msg);
        return;
      }

      toast.success(res.successMessage ?? "Invoice saved.");
      router.push(`/money/${res.invoiceId}`);
    });
  };

  if (clients.length === 0) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Users className="size-5" />
          </div>
          <CardTitle>Add a client first</CardTitle>
          <CardDescription>
            Every invoice belongs to a client. Create a client before making an
            invoice.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/clients" className={buttonVariants({ className: "h-11" })}>
            Go to Clients
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={
              mode === "edit" && initialInvoice
                ? `/money/${initialInvoice.id}`
                : "/money"
            }
            className={buttonVariants({
              variant: "ghost",
              className: "mb-1 h-10 gap-1.5 px-2 text-muted-foreground",
            })}
          >
            <ArrowLeft className="size-4" />
            <span>Back</span>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {mode === "edit" ? "Edit draft invoice" : "New invoice"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Saved as a draft first. Invoice numbers (e.g. INV-001) are assigned
            when you mark it as sent.
          </p>
        </div>
      </div>

      {formError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invoice details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="inv-client">
              Client <span className="text-destructive">*</span>
            </Label>
            <select
              id="inv-client"
              value={clientId}
              onChange={(e) => handleClientChange(e.target.value)}
              required
              className="flex h-11 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.retainer_amount !== null
                    ? ` (${formatINR(c.retainer_amount)}/mo)`
                    : ""}
                </option>
              ))}
            </select>
            {selectedClient?.retainer_amount !== null &&
            selectedClient?.retainer_amount !== undefined ? (
              <p className="text-xs text-muted-foreground">
                Monthly retainer: {formatINR(selectedClient.retainer_amount)}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inv-issue-date">
              Issue date <span className="text-destructive">*</span>
            </Label>
            <Input
              id="inv-issue-date"
              type="date"
              required
              value={issueDate}
              onChange={(e) => handleIssueDateChange(e.target.value)}
              className="h-11"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inv-due-date">
              Due date <span className="text-destructive">*</span>
            </Label>
            <Input
              id="inv-due-date"
              type="date"
              required
              value={dueDate}
              onChange={(e) => {
                setDueDateTouched(true);
                setDueDate(e.target.value);
              }}
              className="h-11"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="inv-period">Period label</Label>
            <Input
              id="inv-period"
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              placeholder="e.g. March 2026"
              className="h-11"
            />
          </div>
        </CardContent>
      </Card>

      {/* Line Items */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Line items</CardTitle>
            <CardDescription>
              Quantities support decimals (e.g. 1.5). No tax/GST is added.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-1.5"
            onClick={addLineItem}
          >
            <Plus className="size-4" />
            <span>Add item</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {items.map((item, idx) => {
            const lineTotal =
              (Number(item.quantity) || 0) * (Number(item.rate) || 0);

            return (
              <div
                key={item.key}
                className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-12 sm:items-end"
              >
                <div className="space-y-1 sm:col-span-6">
                  <Label htmlFor={`item-desc-${item.key}`}>
                    Description {idx + 1}
                  </Label>
                  <Input
                    id={`item-desc-${item.key}`}
                    required
                    value={item.description}
                    onChange={(e) =>
                      updateItem(item.key, "description", e.target.value)
                    }
                    placeholder="e.g. Monthly Social Media Retainer"
                    className="h-11"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 sm:col-span-4">
                  <div className="space-y-1">
                    <Label htmlFor={`item-qty-${item.key}`}>Qty</Label>
                    <Input
                      id={`item-qty-${item.key}`}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0.01"
                      required
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(item.key, "quantity", e.target.value)
                      }
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`item-rate-${item.key}`}>Rate (₹)</Label>
                    <Input
                      id={`item-rate-${item.key}`}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      required
                      value={item.rate}
                      onChange={(e) =>
                        updateItem(item.key, "rate", e.target.value)
                      }
                      placeholder="25000"
                      className="h-11"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                  <span className="text-sm font-semibold sm:text-right">
                    {formatINR(lineTotal)}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Remove line item ${idx + 1}`}
                    disabled={items.length <= 1}
                    onClick={() => removeLineItem(item.key)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Discount, Notes & Live Totals */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Discount &amp; Notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="inv-discount">Discount (₹ INR)</Label>
              <Input
                id="inv-discount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={discountStr}
                onChange={(e) => setDiscountStr(e.target.value)}
                className="h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inv-notes">Notes (shown on invoice)</Label>
              <Textarea
                id="inv-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Thank you for your business!"
                className="min-h-[88px]"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-medium">{formatINR(totals.subtotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Discount</span>
              <span className="font-medium">
                {totals.discount > 0 ? `- ${formatINR(totals.discount)}` : "₹0"}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-3 text-base font-semibold">
              <span>Total</span>
              <span>{formatINR(totals.total)}</span>
            </div>
            {totals.discount > totals.subtotal ? (
              <p className="text-xs text-destructive">
                Discount cannot exceed subtotal.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link
          href={
            mode === "edit" && initialInvoice
              ? `/money/${initialInvoice.id}`
              : "/money"
          }
          className={buttonVariants({
            variant: "outline",
            className: "h-11",
          })}
        >
          Cancel
        </Link>
        <Button
          type="submit"
          className="h-11 sm:min-w-[180px]"
          disabled={isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving...
            </>
          ) : mode === "edit" ? (
            "Save draft changes"
          ) : (
            "Save as draft"
          )}
        </Button>
      </div>
    </form>
  );
}
