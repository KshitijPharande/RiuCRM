"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Copy,
  Download,
  ExternalLink,
  IndianRupee,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteDraftInvoiceAction,
  duplicateInvoiceAction,
  markInvoiceAsSentAction,
} from "@/app/actions/invoices";
import { deletePaymentAction } from "@/app/actions/payments";
import { DeletePaymentDialog } from "@/components/invoices/delete-payment-dialog";
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge";
import { PaymentFormSheet } from "@/components/invoices/payment-form-sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateDDMMYYYY } from "@/lib/date";
import { formatINR } from "@/lib/format";
import {
  buildInvoiceWhatsAppUrl,
  buildUpiPaymentUri,
  getPaymentMethodLabel,
} from "@/lib/invoice-config";
import { downloadInvoicePdf } from "@/lib/invoice-pdf";
import { cn } from "@/lib/utils";
import type {
  BusinessProfile,
  Client,
  DisplayInvoiceStatus,
  InvoiceItem,
  Payment,
} from "@/types/database";

export type InvoiceDetailData = {
  id: string;
  number: string;
  issue_date: string;
  due_date: string;
  period_label: string | null;
  stored_status: "draft" | "sent" | "partially_paid" | "paid";
  display_status: DisplayInvoiceStatus;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  balance: number;
  notes: string | null;
  items: InvoiceItem[];
  payments: Payment[];
  client: Client;
  business: BusinessProfile;
};

export function InvoiceDetailView({
  invoice,
}: {
  invoice: InvoiceDetailData;
}) {
  const router = useRouter();
  const [isMutating, startTransition] = useTransition();
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [sendConfirmOpen, setSendConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [deletePaymentTarget, setDeletePaymentTarget] =
    useState<Payment | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const isDraft = invoice.stored_status === "draft";
  const displayNumber = isDraft ? "Draft" : invoice.number;

  useEffect(() => {
    let active = true;
    if (!invoice.business.upi_id || invoice.total <= 0) {
      return;
    }

    const upiUri = buildUpiPaymentUri({
      upiId: invoice.business.upi_id,
      payeeName:
        invoice.business.owner_name ?? invoice.business.business_name,
      amount: invoice.total,
      invoiceNumber: isDraft ? "Draft" : invoice.number,
    });

    QRCode.toDataURL(upiUri, { width: 180, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [
    invoice.business.upi_id,
    invoice.business.owner_name,
    invoice.business.business_name,
    invoice.total,
    invoice.number,
    isDraft,
  ]);

  const whatsAppUrl = buildInvoiceWhatsAppUrl({
    phone: invoice.client.phone,
    invoiceNumber: invoice.number,
    total: invoice.total,
    businessName: invoice.business.business_name,
    isDraft,
  });

  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      await downloadInvoicePdf({
        number: invoice.number,
        isDraft,
        issue_date: invoice.issue_date,
        due_date: invoice.due_date,
        period_label: invoice.period_label,
        subtotal: invoice.subtotal,
        discount: invoice.discount,
        total: invoice.total,
        notes: invoice.notes,
        items: invoice.items,
        client: invoice.client,
        business: invoice.business,
      });
      toast.success("PDF downloaded.");
    } catch {
      toast.error("Could not generate PDF. Please try again.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleMarkAsSent = () => {
    startTransition(async () => {
      const res = await markInvoiceAsSentAction(invoice.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(res.successMessage ?? "Invoice marked as sent.");
        setSendConfirmOpen(false);
      }
    });
  };

  const handleDuplicate = () => {
    startTransition(async () => {
      const res = await duplicateInvoiceAction(invoice.id);
      if (res.error || !res.invoiceId) {
        toast.error(res.error ?? "Could not duplicate invoice.");
      } else {
        toast.success(res.successMessage ?? "Invoice duplicated as draft.");
        router.push(`/money/${res.invoiceId}`);
      }
    });
  };

  const handleDeleteDraft = () => {
    startTransition(async () => {
      const res = await deleteDraftInvoiceAction(invoice.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Draft invoice deleted.");
        setDeleteConfirmOpen(false);
        router.push("/money");
      }
    });
  };

  const handleDeletePayment = () => {
    if (!deletePaymentTarget) return;
    startTransition(async () => {
      const res = await deletePaymentAction(deletePaymentTarget.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(res.successMessage ?? "Payment deleted.");
        setDeletePaymentTarget(null);
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/money"
          className={buttonVariants({
            variant: "ghost",
            className: "h-11 gap-2 px-2",
          })}
        >
          <ArrowLeft className="size-4" />
          <span>All invoices</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {isDraft ? (
            <>
              <Link
                href={`/money/${invoice.id}/edit`}
                className={buttonVariants({
                  variant: "outline",
                  className: "h-11 gap-2",
                })}
              >
                <Pencil className="size-4" />
                <span>Edit</span>
              </Link>

              <Button
                type="button"
                className="h-11 gap-2"
                disabled={isMutating}
                onClick={() => setSendConfirmOpen(true)}
              >
                <Send className="size-4" />
                <span>Mark as sent</span>
              </Button>
            </>
          ) : null}

          {!isDraft && invoice.balance > 0 ? (
            <Button
              type="button"
              className="h-11 gap-2"
              onClick={() => {
                setEditingPayment(null);
                setPaymentSheetOpen(true);
              }}
            >
              <Plus className="size-4" />
              <span>Record payment</span>
            </Button>
          ) : null}

          <Button
            type="button"
            variant={isDraft || invoice.balance > 0 ? "outline" : "default"}
            className="h-11 gap-2"
            disabled={isGeneratingPdf}
            onClick={handleDownloadPdf}
          >
            {isGeneratingPdf ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            <span>{isGeneratingPdf ? "Preparing PDF..." : "Download PDF"}</span>
          </Button>

          {whatsAppUrl ? (
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-11 gap-2"
              )}
            >
              <MessageCircle className="size-4 text-emerald-600 dark:text-emerald-400" />
              <span>Send on WhatsApp</span>
              <ExternalLink className="size-3 text-muted-foreground" />
            </a>
          ) : (
            <Button variant="outline" className="h-11 gap-2" disabled>
              <MessageCircle className="size-4" />
              <span>No client phone</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            className="h-11 gap-2"
            disabled={isMutating}
            onClick={handleDuplicate}
          >
            <Copy className="size-4" />
            <span>Duplicate</span>
          </Button>

          {isDraft ? (
            <Button
              type="button"
              variant="destructive"
              className="h-11 gap-2"
              disabled={isMutating}
              onClick={() => setDeleteConfirmOpen(true)}
            >
              <Trash2 className="size-4" />
              <span>Delete draft</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* On-screen Invoice Preview */}
      <Card className="overflow-hidden">
        <CardContent className="space-y-6 p-5 sm:p-8">
          {/* Header */}
          <div className="flex flex-col justify-between gap-6 border-b border-border pb-6 sm:flex-row">
            <div className="flex items-start gap-4">
              {invoice.business.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={invoice.business.logo_url}
                  alt={invoice.business.business_name}
                  className="size-14 shrink-0 rounded-lg border border-border object-contain p-1"
                />
              ) : null}
              <div className="space-y-1 text-sm">
                <h1 className="text-xl font-bold text-foreground">
                  {invoice.business.business_name}
                </h1>
                {invoice.business.owner_name ? (
                  <p className="text-muted-foreground">
                    {invoice.business.owner_name}
                  </p>
                ) : null}
                {invoice.business.address ? (
                  <p className="whitespace-pre-line text-muted-foreground">
                    {invoice.business.address}
                  </p>
                ) : null}
                <p className="text-muted-foreground">
                  {[invoice.business.phone, invoice.business.email]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 text-left sm:text-right">
              <div className="flex items-center gap-2 sm:justify-end">
                <span className="font-mono text-lg font-bold tracking-tight">
                  {displayNumber}
                </span>
                <InvoiceStatusBadge status={invoice.display_status} />
              </div>
              <p className="text-sm text-muted-foreground">
                Issue date:{" "}
                <span className="font-medium text-foreground">
                  {formatDateDDMMYYYY(invoice.issue_date)}
                </span>
              </p>
              <p className="text-sm text-muted-foreground">
                Due date:{" "}
                <span className="font-medium text-foreground">
                  {formatDateDDMMYYYY(invoice.due_date)}
                </span>
              </p>
              {invoice.period_label ? (
                <p className="text-sm text-muted-foreground">
                  Period:{" "}
                  <span className="font-medium text-foreground">
                    {invoice.period_label}
                  </span>
                </p>
              ) : null}
            </div>
          </div>

          {/* Bill To */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Bill To
            </p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {invoice.client.name}
            </p>
            <p className="text-sm text-muted-foreground">
              {[invoice.client.instagram_handle, invoice.client.phone]
                .filter(Boolean)
                .join(" · ") || "No contact info"}
            </p>
          </div>

          {/* Line Items */}
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Description</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Qty</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Rate</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoice.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3.5 py-3 font-medium">
                      {item.description}
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums">
                      {formatINR(item.rate)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-medium tabular-nums">
                      {formatINR(item.quantity * item.rate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium tabular-nums">
                  {formatINR(invoice.subtotal)}
                </span>
              </div>
              {invoice.discount > 0 ? (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Discount</span>
                  <span className="font-medium tabular-nums">
                    - {formatINR(invoice.discount)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between rounded-lg bg-primary/10 px-3 py-2.5 text-base font-bold text-primary">
                <span>Total</span>
                <span className="tabular-nums">{formatINR(invoice.total)}</span>
              </div>
              {!isDraft ? (
                <>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-muted-foreground">Paid</span>
                    <span className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatINR(invoice.paid)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-2 font-semibold">
                    <span>Balance due</span>
                    <span
                      className={cn(
                        "tabular-nums",
                        invoice.display_status === "overdue"
                          ? "text-destructive"
                          : ""
                      )}
                    >
                      {formatINR(Math.max(0, invoice.balance))}
                    </span>
                  </div>
                </>
              ) : null}
            </div>
          </div>

          {/* Notes */}
          {invoice.notes ? (
            <div className="border-t border-border pt-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Notes
              </p>
              <p className="mt-1 whitespace-pre-line text-foreground">
                {invoice.notes}
              </p>
            </div>
          ) : null}

          {/* Payment details + UPI QR */}
          <div className="flex flex-col justify-between gap-6 border-t border-border pt-5 sm:flex-row sm:items-start">
            <div className="space-y-2 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Payment Details
              </p>
              {invoice.business.upi_id ? (
                <p>
                  <span className="text-muted-foreground">UPI ID: </span>
                  <span className="font-mono font-medium">
                    {invoice.business.upi_id}
                  </span>
                </p>
              ) : (
                <p className="text-muted-foreground">
                  No UPI ID configured yet.{" "}
                  <Link
                    href="/settings"
                    className="underline underline-offset-4 hover:text-primary"
                  >
                    Add in Settings
                  </Link>
                </p>
              )}
              {invoice.business.bank_details ? (
                <p className="whitespace-pre-line text-muted-foreground">
                  {invoice.business.bank_details}
                </p>
              ) : null}
            </div>

            {invoice.business.upi_id && invoice.total > 0 && qrDataUrl ? (
              <div className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-white p-3 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt="UPI payment QR code"
                  className="size-32"
                />
                <span className="text-[11px] font-medium text-zinc-700">
                  Scan to pay {formatINR(invoice.total)}
                </span>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Payments Card */}
      {!isDraft ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <IndianRupee className="size-4 text-primary" />
                <CardTitle className="text-base">Payments</CardTitle>
                <Badge variant="secondary">{invoice.payments.length}</Badge>
              </div>
              <CardDescription>
                {invoice.balance > 0
                  ? `${formatINR(invoice.balance)} remaining out of ${formatINR(invoice.total)}.`
                  : `Fully paid (${formatINR(invoice.total)}).`}
              </CardDescription>
            </div>

            {invoice.balance > 0 ? (
              <Button
                type="button"
                className="h-11 gap-2"
                onClick={() => {
                  setEditingPayment(null);
                  setPaymentSheetOpen(true);
                }}
              >
                <Plus className="size-4" />
                <span>Record payment</span>
              </Button>
            ) : null}
          </CardHeader>

          <CardContent>
            {invoice.payments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                No payments recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border">
                {invoice.payments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold tabular-nums">
                          {formatINR(payment.amount)}
                        </span>
                        <Badge variant="outline">
                          {getPaymentMethodLabel(payment.method)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatDateDDMMYYYY(payment.paid_on)}
                        </span>
                      </div>
                      {payment.note ? (
                        <p className="text-xs text-muted-foreground">
                          {payment.note}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1 self-end sm:self-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-11"
                        aria-label="Edit payment"
                        onClick={() => {
                          setEditingPayment(payment);
                          setPaymentSheetOpen(true);
                        }}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-11 text-muted-foreground hover:text-destructive"
                        aria-label="Delete payment"
                        onClick={() => setDeletePaymentTarget(payment)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      <PaymentFormSheet
        open={paymentSheetOpen}
        onOpenChange={setPaymentSheetOpen}
        invoiceId={invoice.id}
        invoiceNumber={invoice.number}
        remainingBalance={invoice.balance}
        payment={editingPayment}
      />

      <DeletePaymentDialog
        open={Boolean(deletePaymentTarget)}
        onOpenChange={(open) => {
          if (!open) setDeletePaymentTarget(null);
        }}
        amount={Number(deletePaymentTarget?.amount ?? 0)}
        isPending={isMutating}
        onConfirm={handleDeletePayment}
      />

      {/* Mark as sent confirmation */}
      <AlertDialog open={sendConfirmOpen} onOpenChange={setSendConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-primary/15 text-primary">
              <Send className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Mark invoice as sent?</AlertDialogTitle>
            <AlertDialogDescription>
              This assigns the next sequential invoice number (for example{" "}
              <span className="font-mono font-medium">INV-001</span>) and locks
              editing and deletion so invoice numbers are never skipped or
              reused.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11" disabled={isMutating}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="h-11"
              disabled={isMutating}
              onClick={handleMarkAsSent}
            >
              {isMutating ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Finalizing...
                </>
              ) : (
                "Assign number & mark sent"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete draft confirmation */}
      <AlertDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/15 text-destructive">
              <Trash2 className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Delete draft invoice?</AlertDialogTitle>
            <AlertDialogDescription>
              This draft for {invoice.client.name} ({formatINR(invoice.total)})
              will be permanently deleted. No sequential invoice number was
              used.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11" disabled={isMutating}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="h-11"
              disabled={isMutating}
              onClick={handleDeleteDraft}
            >
              {isMutating ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete draft"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
