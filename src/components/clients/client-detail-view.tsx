"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CalendarClock,
  ExternalLink,
  FolderOpen,
  MessageCircle,
  Palette,
  Pencil,
  Phone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteClientPermanentlyAction,
  toggleArchiveClientAction,
} from "@/app/actions/clients";
import { ClientFormSheet } from "@/components/clients/client-form-sheet";
import {
  ClientInvoicesSection,
  type ClientInvoiceRow,
} from "@/components/clients/client-invoices-section";
import { DeleteClientDialog } from "@/components/clients/delete-client-dialog";
import { ClientContentSection } from "@/components/content/client-content-section";
import type { ClientOption } from "@/components/content/content-form-sheet";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatINR,
  formatInstagramHandle,
  formatOrdinalDay,
  formatTelUrl,
  formatWhatsAppUrl,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Client, ContentItem, Payment } from "@/types/database";

type ClientDetailViewProps = {
  client: Client;
  hasInvoices: boolean;
  contentItems: ContentItem[];
  clientOptions: ClientOption[];
  invoices: ClientInvoiceRow[];
  payments: (Payment & { invoice_number: string })[];
};

export function ClientDetailView({
  client,
  hasInvoices,
  contentItems,
  clientOptions,
  invoices,
  payments,
}: ClientDetailViewProps) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isMutating, startTransition] = useTransition();

  const handle = formatInstagramHandle(client.instagram_handle);
  const telUrl = formatTelUrl(client.phone);
  const waUrl = formatWhatsAppUrl(client.phone);

  const handleToggleArchive = () => {
    const nextArchived = !client.archived;
    startTransition(async () => {
      const res = await toggleArchiveClientAction(client.id, nextArchived);
      if (res.error) {
        toast.error(res.error);
      } else if (nextArchived) {
        toast.success(`${client.name} archived.`, {
          action: {
            label: "Undo",
            onClick: () => {
              startTransition(async () => {
                const undoRes = await toggleArchiveClientAction(client.id, false);
                if (undoRes.error) {
                  toast.error(undoRes.error);
                } else {
                  toast.success(`${client.name} restored.`);
                }
              });
            },
          },
        });
      } else {
        toast.success(`${client.name} restored to active clients.`);
      }
    });
  };

  const handlePermanentDelete = () => {
    startTransition(async () => {
      const res = await deleteClientPermanentlyAction(client.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(res.successMessage ?? "Client permanently deleted.");
        setDeleteOpen(false);
        router.push("/clients");
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/clients"
          className={buttonVariants({
            variant: "ghost",
            className: "h-11 gap-2 px-2",
          })}
        >
          <ArrowLeft className="size-4" />
          <span>All clients</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-2"
            onClick={() => setEditOpen(true)}
            disabled={isMutating}
          >
            <Pencil className="size-4" />
            <span>Edit</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            className="h-11 gap-2"
            onClick={handleToggleArchive}
            disabled={isMutating}
          >
            {client.archived ? (
              <>
                <ArchiveRestore className="size-4" />
                <span>Restore</span>
              </>
            ) : (
              <>
                <Archive className="size-4" />
                <span>Archive</span>
              </>
            )}
          </Button>

          {client.archived ? (
            <Button
              type="button"
              variant="destructive"
              className="h-11 gap-2"
              onClick={() => setDeleteOpen(true)}
              disabled={isMutating}
            >
              <Trash2 className="size-4" />
              <span>Delete permanently</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Header Card */}
      <Card className="overflow-hidden">
        <div className="h-2 w-full" style={{ backgroundColor: client.color }} />
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: client.color }}
                  aria-hidden="true"
                />
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  {client.name}
                </h1>
                {client.archived ? (
                  <Badge variant="outline">Archived</Badge>
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">
                {handle ?? "No Instagram handle added"}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Monthly Retainer
              </p>
              <p className="text-xl font-semibold">
                {client.retainer_amount !== null
                  ? formatINR(client.retainer_amount)
                  : "Not set"}
              </p>
            </div>
          </div>

          {/* Quick action buttons */}
          <div className="grid grid-cols-2 gap-2 pt-2 sm:flex sm:flex-wrap">
            {client.drive_link ? (
              <a
                href={client.drive_link}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-11 gap-2"
                )}
              >
                <FolderOpen className="size-4" />
                <span>Open Drive</span>
                <ExternalLink className="size-3 text-muted-foreground" />
              </a>
            ) : (
              <Button variant="outline" className="h-11 gap-2" disabled>
                <FolderOpen className="size-4" />
                <span>No Drive link</span>
              </Button>
            )}

            {client.canva_link ? (
              <a
                href={client.canva_link}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-11 gap-2"
                )}
              >
                <Palette className="size-4" />
                <span>Open Canva</span>
                <ExternalLink className="size-3 text-muted-foreground" />
              </a>
            ) : (
              <Button variant="outline" className="h-11 gap-2" disabled>
                <Palette className="size-4" />
                <span>No Canva link</span>
              </Button>
            )}

            {telUrl ? (
              <a
                href={telUrl}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-11 gap-2"
                )}
              >
                <Phone className="size-4" />
                <span>Call</span>
              </a>
            ) : (
              <Button variant="outline" className="h-11 gap-2" disabled>
                <Phone className="size-4" />
                <span>No phone</span>
              </Button>
            )}

            {waUrl ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "default" }),
                  "h-11 gap-2"
                )}
              >
                <MessageCircle className="size-4" />
                <span>WhatsApp</span>
                <ExternalLink className="size-3 opacity-80" />
              </a>
            ) : (
              <Button variant="outline" className="h-11 gap-2" disabled>
                <MessageCircle className="size-4" />
                <span>No WhatsApp</span>
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>

      {/* Details Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="size-4 text-primary" />
              Retainer &amp; Deliverables
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4 border-b border-border pb-2.5">
              <span className="text-muted-foreground">Billing day</span>
              <span className="font-medium">
                {client.billing_day
                  ? `${formatOrdinalDay(client.billing_day)} of every month`
                  : "Not set"}
              </span>
            </div>
            <div>
              <p className="text-muted-foreground">Monthly deliverables</p>
              <p className="mt-1 whitespace-pre-wrap font-medium">
                {client.deliverables ?? "No deliverables noted yet."}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contact &amp; Notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4 border-b border-border pb-2.5">
              <span className="text-muted-foreground">Phone</span>
              <span className="font-medium">{client.phone ?? "Not set"}</span>
            </div>
            <div>
              <p className="text-muted-foreground">Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-foreground">
                {client.notes ?? "No notes added yet."}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Content Section */}
      <ClientContentSection
        clientId={client.id}
        clientName={client.name}
        clients={clientOptions}
        items={contentItems}
      />

      {/* Invoices & Payment History Section */}
      <ClientInvoicesSection
        clientId={client.id}
        clientName={client.name}
        invoices={invoices}
        payments={payments}
      />

      <ClientFormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        client={client}
      />

      <DeleteClientDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        clientName={client.name}
        hasInvoices={hasInvoices}
        isPending={isMutating}
        onConfirm={handlePermanentDelete}
      />
    </div>
  );
}
