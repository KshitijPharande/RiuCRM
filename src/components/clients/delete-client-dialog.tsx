"use client";

import { Loader2, ShieldAlert, Trash2 } from "lucide-react";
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

type DeleteClientDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientName: string;
  hasInvoices: boolean;
  isPending: boolean;
  onConfirm: () => void;
};

export function DeleteClientDialog({
  open,
  onOpenChange,
  clientName,
  hasInvoices,
  isPending,
  onConfirm,
}: DeleteClientDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia
            className={
              hasInvoices
                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                : "bg-destructive/15 text-destructive"
            }
          >
            {hasInvoices ? (
              <ShieldAlert className="size-5" />
            ) : (
              <Trash2 className="size-5" />
            )}
          </AlertDialogMedia>
          <AlertDialogTitle>
            {hasInvoices
              ? "Cannot delete client"
              : `Delete ${clientName} permanently?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {hasInvoices
              ? `${clientName} has existing invoices. Permanent deletion is blocked so your financial and payment records stay intact. Keep this client archived instead.`
              : `This will permanently remove ${clientName} and all of their content items. Tasks linked to them will become unassigned. This cannot be undone.`}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel className="h-11" disabled={isPending}>
            {hasInvoices ? "Close" : "Cancel"}
          </AlertDialogCancel>
          {!hasInvoices ? (
            <AlertDialogAction
              variant="destructive"
              className="h-11"
              disabled={isPending}
              onClick={onConfirm}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete permanently"
              )}
            </AlertDialogAction>
          ) : null}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
