"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteClientPermanentlyAction,
  toggleArchiveClientAction,
} from "@/app/actions/clients";
import { ClientFormSheet } from "@/components/clients/client-form-sheet";
import { DeleteClientDialog } from "@/components/clients/delete-client-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatINR, formatInstagramHandle, formatOrdinalDay } from "@/lib/format";
import type { Client } from "@/types/database";

type ClientsListViewProps = {
  clients: Client[];
  invoiceClientIds: string[];
};

export function ClientsListView({
  clients,
  invoiceClientIds,
}: ClientsListViewProps) {
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);
  const [isMutating, startTransition] = useTransition();

  const invoiceClientIdSet = useMemo(
    () => new Set(invoiceClientIds),
    [invoiceClientIds]
  );

  const activeCount = useMemo(
    () => clients.filter((c) => !c.archived).length,
    [clients]
  );
  const archivedCount = clients.length - activeCount;

  const visibleClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((client) => {
      if (!showArchived && client.archived) return false;
      if (showArchived && !client.archived) return false;
      if (!q) return true;

      return (
        client.name.toLowerCase().includes(q) ||
        (client.instagram_handle ?? "").toLowerCase().includes(q) ||
        (client.deliverables ?? "").toLowerCase().includes(q) ||
        (client.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [clients, search, showArchived]);

  const handleRestore = (client: Client) => {
    startTransition(async () => {
      const res = await toggleArchiveClientAction(client.id, false);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(`${client.name} restored.`);
      }
    });
  };

  const handlePermanentDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteClientPermanentlyAction(deleteTarget.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(res.successMessage ?? "Client permanently deleted.");
        setDeleteTarget(null);
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Clients
            </h1>
            <Badge variant="secondary">
              {showArchived ? `${archivedCount} archived` : `${activeCount} active`}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage retainers, brand links, and contact shortcuts.
          </p>
        </div>

        <Button className="h-11 gap-2" onClick={() => setSheetOpen(true)}>
          <Plus className="size-4" />
          <span>Add client</span>
        </Button>
      </div>

      {/* Search & Archived toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, @handle, deliverables..."
            className="h-11 pl-9 pr-10"
            aria-label="Search clients"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        <Button
          type="button"
          variant={showArchived ? "default" : "outline"}
          className="h-11 justify-center gap-2"
          onClick={() => setShowArchived((prev) => !prev)}
        >
          <Archive className="size-4" />
          <span>
            {showArchived
              ? "Showing archived"
              : `Archived (${archivedCount})`}
          </span>
        </Button>
      </div>

      {/* Empty states & Grid */}
      {visibleClients.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              {showArchived ? (
                <Archive className="size-5" />
              ) : (
                <Users className="size-5" />
              )}
            </div>
            {search.trim() ? (
              <>
                <p className="text-base font-medium">No matching clients</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  No {showArchived ? "archived" : "active"} clients matched &ldquo;
                  {search.trim()}&rdquo;.
                </p>
                <Button
                  variant="outline"
                  className="mt-1 h-11"
                  onClick={() => setSearch("")}
                >
                  Clear search
                </Button>
              </>
            ) : showArchived ? (
              <>
                <p className="text-base font-medium">No archived clients</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  When you archive a past client, they&apos;ll move here so
                  their content and invoice history stay safe.
                </p>
                <Button
                  variant="outline"
                  className="mt-1 h-11"
                  onClick={() => setShowArchived(false)}
                >
                  Back to active clients
                </Button>
              </>
            ) : (
              <>
                <p className="text-base font-medium">No clients yet</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Add your first monthly retainer client to keep their Drive
                  folder, Canva link, WhatsApp, and fees in one place.
                </p>
                <Button
                  className="mt-1 h-11 gap-2"
                  onClick={() => setSheetOpen(true)}
                >
                  <Plus className="size-4" />
                  <span>Add your first client</span>
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleClients.map((client) => {
            const handle = formatInstagramHandle(client.instagram_handle);
            const fee =
              client.retainer_amount !== null
                ? `${formatINR(client.retainer_amount)}/mo`
                : "No retainer set";

            return (
              <Card
                key={client.id}
                className="group relative overflow-hidden transition-colors hover:border-primary/40"
              >
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: client.color }}
                />
                <CardContent className="flex h-full flex-col justify-between gap-4 p-4">
                  <Link
                    href={`/clients/${client.id}`}
                    className="block space-y-2 focus-visible:outline-none"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold text-foreground group-hover:text-primary">
                          {client.name}
                        </h2>
                        <p className="truncate text-sm text-muted-foreground">
                          {handle ?? "No Instagram handle"}
                        </p>
                      </div>
                      {client.archived ? (
                        <Badge variant="outline">Archived</Badge>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
                      <span className="font-medium text-foreground">{fee}</span>
                      {client.billing_day ? (
                        <span className="text-xs text-muted-foreground">
                          Bills {formatOrdinalDay(client.billing_day)}
                        </span>
                      ) : null}
                    </div>
                  </Link>

                  {client.archived ? (
                    <div className="flex items-center gap-2 border-t border-border pt-3">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 flex-1 gap-1.5"
                        disabled={isMutating}
                        onClick={() => handleRestore(client)}
                      >
                        <ArchiveRestore className="size-4" />
                        <span>Restore</span>
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        className="h-11 gap-1.5 px-3"
                        disabled={isMutating}
                        onClick={() => setDeleteTarget(client)}
                        aria-label={`Delete ${client.name} permanently`}
                      >
                        <Trash2 className="size-4" />
                        <span>Delete</span>
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ClientFormSheet open={sheetOpen} onOpenChange={setSheetOpen} />

      <DeleteClientDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        clientName={deleteTarget?.name ?? "this client"}
        hasInvoices={
          deleteTarget ? invoiceClientIdSet.has(deleteTarget.id) : false
        }
        isPending={isMutating}
        onConfirm={handlePermanentDelete}
      />
    </div>
  );
}
