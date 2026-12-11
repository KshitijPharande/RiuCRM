"use client";

import { useActionState, useEffect, useState } from "react";
import { Building2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveBusinessProfileAction } from "@/app/actions/business-profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/validations/helpers";
import type { BusinessProfile } from "@/types/database";

type BusinessProfileFormProps = {
  mode: "onboarding" | "settings";
  initialProfile?: BusinessProfile | null;
  defaultEmail?: string | null;
};

const INITIAL_STATE: ActionState = {};

export function BusinessProfileForm({
  mode,
  initialProfile,
  defaultEmail,
}: BusinessProfileFormProps) {
  const [state, formAction, isPending] = useActionState(
    saveBusinessProfileAction,
    INITIAL_STATE
  );

  const [prefixPreview, setPrefixPreview] = useState(
    initialProfile?.invoice_prefix ?? "INV"
  );
  const [logoUrl, setLogoUrl] = useState(initialProfile?.logo_url ?? "");
  const [logoPreviewFailed, setLogoPreviewFailed] = useState(false);

  const nextNum = initialProfile?.next_invoice_number ?? 1;
  const formattedPrefix = (prefixPreview.trim() || "INV").toUpperCase();
  const formattedNextInvoice = `${formattedPrefix}-${String(nextNum).padStart(3, "0")}`;

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
  }, [state.error]);

  useEffect(() => {
    if (state.successMessage) {
      toast.success(state.successMessage);
    }
  }, [state.successMessage]);

  const isOnboarding = mode === "onboarding";

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="mode" value={mode} />

      {state.error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {state.error}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="business_name">
            Business name <span className="text-destructive">*</span>
          </Label>
          <Input
            id="business_name"
            name="business_name"
            required
            defaultValue={initialProfile?.business_name ?? ""}
            placeholder="e.g. Studio Bloom Digital"
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.business_name)}
          />
          {state.fieldErrors?.business_name ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.business_name}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="owner_name">Your name</Label>
          <Input
            id="owner_name"
            name="owner_name"
            defaultValue={initialProfile?.owner_name ?? ""}
            placeholder="e.g. Riya Sharma"
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.owner_name)}
          />
          {state.fieldErrors?.owner_name ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.owner_name}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={initialProfile?.phone ?? ""}
            placeholder="e.g. +91 98765 43210"
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.phone)}
          />
          {state.fieldErrors?.phone ? (
            <p className="text-xs text-destructive">{state.fieldErrors.phone}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Business email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            defaultValue={initialProfile?.email ?? defaultEmail ?? ""}
            placeholder="e.g. hello@studiobloom.in"
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.email)}
          />
          {state.fieldErrors?.email ? (
            <p className="text-xs text-destructive">{state.fieldErrors.email}</p>
          ) : null}
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="logo_url">Logo URL (optional)</Label>
          <div className="flex items-center gap-3">
            <Input
              id="logo_url"
              name="logo_url"
              type="url"
              inputMode="url"
              value={logoUrl}
              onChange={(e) => {
                setLogoUrl(e.target.value);
                setLogoPreviewFailed(false);
              }}
              placeholder="https://example.com/logo.png"
              className="h-11 flex-1"
              aria-invalid={Boolean(state.fieldErrors?.logo_url)}
            />
            <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
              {logoUrl && !logoPreviewFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt="Logo preview"
                  className="size-full object-contain p-1"
                  onError={() => setLogoPreviewFailed(true)}
                />
              ) : (
                <Building2 className="size-4 text-muted-foreground" />
              )}
            </div>
          </div>
          {state.fieldErrors?.logo_url ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.logo_url}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="address">Address</Label>
          <Textarea
            id="address"
            name="address"
            rows={2}
            defaultValue={initialProfile?.address ?? ""}
            placeholder="City, State (shown on invoices)"
            className="min-h-[76px]"
            aria-invalid={Boolean(state.fieldErrors?.address)}
          />
          {state.fieldErrors?.address ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.address}
            </p>
          ) : null}
        </div>
      </div>

      <div className="border-t border-border pt-5">
        <h3 className="text-sm font-medium text-foreground">
          Invoicing &amp; Payment Details
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Used when generating invoices and UPI payment links. No GST fields are
          added.
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="invoice_prefix">Invoice prefix</Label>
            <Input
              id="invoice_prefix"
              name="invoice_prefix"
              value={prefixPreview}
              onChange={(e) => setPrefixPreview(e.target.value)}
              placeholder="INV"
              maxLength={10}
              className="h-11 uppercase"
              aria-invalid={Boolean(state.fieldErrors?.invoice_prefix)}
            />
            <p className="text-xs text-muted-foreground">
              Next invoice number:{" "}
              <span className="font-mono font-medium text-foreground">
                {formattedNextInvoice}
              </span>
            </p>
            {state.fieldErrors?.invoice_prefix ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.invoice_prefix}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="default_due_days">Default payment terms (days)</Label>
            <Input
              id="default_due_days"
              name="default_due_days"
              type="number"
              inputMode="numeric"
              min={0}
              max={90}
              defaultValue={initialProfile?.default_due_days ?? 7}
              className="h-11"
              aria-invalid={Boolean(state.fieldErrors?.default_due_days)}
            />
            <p className="text-xs text-muted-foreground">
              New invoices default their due date to this many days after issue.
            </p>
            {state.fieldErrors?.default_due_days ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.default_due_days}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="upi_id">UPI ID</Label>
            <Input
              id="upi_id"
              name="upi_id"
              defaultValue={initialProfile?.upi_id ?? ""}
              placeholder="e.g. riya@okaxis"
              className="h-11"
              aria-invalid={Boolean(state.fieldErrors?.upi_id)}
            />
            {state.fieldErrors?.upi_id ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.upi_id}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="bank_details">Bank details</Label>
            <Textarea
              id="bank_details"
              name="bank_details"
              rows={3}
              defaultValue={initialProfile?.bank_details ?? ""}
              placeholder={"Account holder name\nAccount number\nIFSC code & bank name"}
              className="min-h-[88px]"
              aria-invalid={Boolean(state.fieldErrors?.bank_details)}
            />
            {state.fieldErrors?.bank_details ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.bank_details}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button
          type="submit"
          className="h-11 w-full sm:w-auto sm:min-w-[180px]"
          disabled={isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving...
            </>
          ) : isOnboarding ? (
            "Save & open Today"
          ) : (
            "Save changes"
          )}
        </Button>
      </div>
    </form>
  );
}
