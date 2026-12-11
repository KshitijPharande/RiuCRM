"use client";

import { useActionState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createPaymentAction,
  updatePaymentAction,
} from "@/app/actions/payments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { getTodayISTDateString } from "@/lib/date";
import { formatINR } from "@/lib/format";
import { PAYMENT_METHODS, roundCurrency } from "@/lib/invoice-config";
import type { ActionState } from "@/lib/validations/helpers";
import type { Payment } from "@/types/database";

type PaymentFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  invoiceNumber: string;
  remainingBalance: number;
  payment?: Payment | null;
};

const INITIAL_STATE: ActionState = {};

function PaymentFormBody({
  invoiceId,
  remainingBalance,
  payment,
  onSuccess,
}: {
  invoiceId: string;
  remainingBalance: number;
  payment?: Payment | null;
  onSuccess: () => void;
}) {
  const isEditing = Boolean(payment);
  const boundAction = payment
    ? updatePaymentAction.bind(null, payment.id)
    : createPaymentAction.bind(null, invoiceId);

  const [state, formAction, isPending] = useActionState(
    boundAction,
    INITIAL_STATE
  );

  const maxAllowed = roundCurrency(
    remainingBalance + (payment ? Number(payment.amount) : 0)
  );
  const defaultAmount = payment
    ? String(payment.amount)
    : String(Math.max(0, roundCurrency(remainingBalance)));

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
  }, [state.error]);

  useEffect(() => {
    if (state.successMessage) {
      toast.success(state.successMessage);
      onSuccess();
    }
  }, [state.successMessage, onSuccess]);

  return (
    <form action={formAction} className="flex flex-1 flex-col gap-4 px-4 pb-6">
      {state.error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {state.error}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="payment-amount">
          Amount (₹ INR) <span className="text-destructive">*</span>
        </Label>
        <Input
          id="payment-amount"
          name="amount"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0.01"
          max={maxAllowed}
          required
          defaultValue={defaultAmount}
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.amount)}
        />
        <p className="text-xs text-muted-foreground">
          {isEditing ? "Maximum allowed" : "Remaining balance"}:{" "}
          <span className="font-medium text-foreground">
            {formatINR(maxAllowed)}
          </span>
        </p>
        {state.fieldErrors?.amount ? (
          <p className="text-xs text-destructive">{state.fieldErrors.amount}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="payment-date">
            Payment date <span className="text-destructive">*</span>
          </Label>
          <Input
            id="payment-date"
            name="paid_on"
            type="date"
            required
            defaultValue={payment?.paid_on ?? getTodayISTDateString(0)}
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.paid_on)}
          />
          {state.fieldErrors?.paid_on ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.paid_on}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="payment-method">Method</Label>
          <select
            id="payment-method"
            name="method"
            defaultValue={payment?.method ?? "upi"}
            className="flex h-11 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="payment-note">Note (optional)</Label>
        <Textarea
          id="payment-note"
          name="note"
          rows={2}
          defaultValue={payment?.note ?? ""}
          placeholder="e.g. GPay ref #1234 or advance 50%"
          className="min-h-[76px]"
        />
      </div>

      <div className="mt-auto pt-2">
        <Button type="submit" className="h-11 w-full" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving...
            </>
          ) : isEditing ? (
            "Save changes"
          ) : (
            "Record payment"
          )}
        </Button>
      </div>
    </form>
  );
}

export function PaymentFormSheet({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  remainingBalance,
  payment,
}: PaymentFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="pb-2">
          <SheetTitle>
            {payment ? "Edit payment" : `Record payment for ${invoiceNumber}`}
          </SheetTitle>
          <SheetDescription>
            Partial payments are supported—the invoice status updates
            automatically.
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <PaymentFormBody
            key={payment?.id ?? `new-pay-${invoiceId}-${remainingBalance}`}
            invoiceId={invoiceId}
            remainingBalance={remainingBalance}
            payment={payment}
            onSuccess={() => onOpenChange(false)}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
