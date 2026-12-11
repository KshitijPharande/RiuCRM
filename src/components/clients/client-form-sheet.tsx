"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createClientAction,
  updateClientAction,
  type ClientActionState,
} from "@/app/actions/clients";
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
import { CLIENT_PRESET_COLORS } from "@/lib/validations/client";
import type { Client } from "@/types/database";

type ClientFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: Client | null;
};

const INITIAL_STATE: ClientActionState = {};
const BILLING_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

function ClientFormBody({
  client,
  onSuccess,
}: {
  client?: Client | null;
  onSuccess: () => void;
}) {
  const isEditing = Boolean(client);
  const boundAction = client
    ? updateClientAction.bind(null, client.id)
    : createClientAction;

  const [state, formAction, isPending] = useActionState(
    boundAction,
    INITIAL_STATE
  );
  const [selectedColor, setSelectedColor] = useState(
    client?.color ?? CLIENT_PRESET_COLORS[0].hex
  );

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
    <form action={formAction} className="flex flex-1 flex-col gap-5 px-4 pb-6">
      {state.error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {state.error}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="client-name">
          Client name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="client-name"
          name="name"
          required
          defaultValue={client?.name ?? ""}
          placeholder="e.g. Bloom Skincare"
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.name)}
        />
        {state.fieldErrors?.name ? (
          <p className="text-xs text-destructive">{state.fieldErrors.name}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label>Client colour</Label>
        <input type="hidden" name="color" value={selectedColor} />
        <div className="flex flex-wrap gap-2">
          {CLIENT_PRESET_COLORS.map((preset) => {
            const active =
              selectedColor.toLowerCase() === preset.hex.toLowerCase();
            return (
              <button
                key={preset.hex}
                type="button"
                aria-label={`Select ${preset.label} colour`}
                aria-pressed={active}
                onClick={() => setSelectedColor(preset.hex)}
                className="flex size-11 items-center justify-center rounded-full border border-border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                style={{ backgroundColor: preset.hex }}
              >
                {active ? (
                  <Check className="size-4 text-white drop-shadow" />
                ) : null}
              </button>
            );
          })}
        </div>
        {state.fieldErrors?.color ? (
          <p className="text-xs text-destructive">{state.fieldErrors.color}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="client-ig">Instagram handle</Label>
          <Input
            id="client-ig"
            name="instagram_handle"
            defaultValue={client?.instagram_handle ?? ""}
            placeholder="@bloomskincare"
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.instagram_handle)}
          />
          {state.fieldErrors?.instagram_handle ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.instagram_handle}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="client-phone">Phone (WhatsApp)</Label>
          <Input
            id="client-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={client?.phone ?? ""}
            placeholder="+91 98765 43210"
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.phone)}
          />
          {state.fieldErrors?.phone ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.phone}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="client-retainer">Monthly retainer (₹ INR)</Label>
          <Input
            id="client-retainer"
            name="retainer_amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            defaultValue={
              client?.retainer_amount !== null &&
              client?.retainer_amount !== undefined
                ? String(client.retainer_amount)
                : ""
            }
            placeholder="25000"
            className="h-11"
            aria-invalid={Boolean(state.fieldErrors?.retainer_amount)}
          />
          {state.fieldErrors?.retainer_amount ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.retainer_amount}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="client-billing-day">Billing day (1–28)</Label>
          <select
            id="client-billing-day"
            name="billing_day"
            defaultValue={
              client?.billing_day ? String(client.billing_day) : ""
            }
            className="flex h-11 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          >
            <option value="">Not set</option>
            {BILLING_DAYS.map((day) => (
              <option key={day} value={day}>
                Day {day} of month
              </option>
            ))}
          </select>
          {state.fieldErrors?.billing_day ? (
            <p className="text-xs text-destructive">
              {state.fieldErrors.billing_day}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="client-deliverables">Monthly deliverables</Label>
        <Input
          id="client-deliverables"
          name="deliverables"
          defaultValue={client?.deliverables ?? ""}
          placeholder="e.g. 12 reels, 8 posts, 20 stories"
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.deliverables)}
        />
        {state.fieldErrors?.deliverables ? (
          <p className="text-xs text-destructive">
            {state.fieldErrors.deliverables}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="client-drive">Google Drive folder link</Label>
        <Input
          id="client-drive"
          name="drive_link"
          type="url"
          inputMode="url"
          defaultValue={client?.drive_link ?? ""}
          placeholder="https://drive.google.com/..."
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.drive_link)}
        />
        {state.fieldErrors?.drive_link ? (
          <p className="text-xs text-destructive">
            {state.fieldErrors.drive_link}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="client-canva">Canva link</Label>
        <Input
          id="client-canva"
          name="canva_link"
          type="url"
          inputMode="url"
          defaultValue={client?.canva_link ?? ""}
          placeholder="https://www.canva.com/..."
          className="h-11"
          aria-invalid={Boolean(state.fieldErrors?.canva_link)}
        />
        {state.fieldErrors?.canva_link ? (
          <p className="text-xs text-destructive">
            {state.fieldErrors.canva_link}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="client-notes">Notes</Label>
        <Textarea
          id="client-notes"
          name="notes"
          rows={3}
          defaultValue={client?.notes ?? ""}
          placeholder="Brand tone, posting preferences, key contacts..."
          className="min-h-[88px]"
          aria-invalid={Boolean(state.fieldErrors?.notes)}
        />
        {state.fieldErrors?.notes ? (
          <p className="text-xs text-destructive">{state.fieldErrors.notes}</p>
        ) : null}
      </div>

      <div className="mt-auto flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button
          type="submit"
          className="h-11 w-full sm:w-auto sm:min-w-[150px]"
          disabled={isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving...
            </>
          ) : isEditing ? (
            "Save changes"
          ) : (
            "Add client"
          )}
        </Button>
      </div>
    </form>
  );
}

export function ClientFormSheet({
  open,
  onOpenChange,
  client,
}: ClientFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto sm:max-w-lg"
      >
        <SheetHeader className="pb-2">
          <SheetTitle>{client ? "Edit client" : "Add client"}</SheetTitle>
          <SheetDescription>
            {client
              ? "Update client retainer, links, and contact details."
              : "Add a retainer client to track content and billing."}
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <ClientFormBody
            key={client?.id ?? "new-client"}
            client={client}
            onSuccess={() => onOpenChange(false)}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
