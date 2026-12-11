"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Copy,
  ExternalLink,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteContentItemAction,
  duplicateContentItemAction,
} from "@/app/actions/content";
import {
  ContentFormSheet,
  type ClientOption,
} from "@/components/content/content-form-sheet";
import { ContentStatusBadge } from "@/components/content/content-status-badge";
import { DeleteContentDialog } from "@/components/content/delete-content-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CONTENT_STATUSES,
  CONTENT_TYPES,
  getContentTypeConfig,
  type ContentStatus,
  type ContentType,
} from "@/lib/content-config";
import { formatDateDDMMYYYY } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { ContentItem } from "@/types/database";

type ClientContentSectionProps = {
  clientId: string;
  clientName: string;
  clients: ClientOption[];
  items: ContentItem[];
};

export function ClientContentSection({
  clientId,
  clientName,
  clients,
  items,
}: ClientContentSectionProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | ContentStatus>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | ContentType>("all");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContentItem | null>(null);
  const [isMutating, startTransition] = useTransition();

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      return true;
    });
  }, [items, statusFilter, typeFilter]);

  const hasFilters = statusFilter !== "all" || typeFilter !== "all";

  const openAdd = () => {
    setEditingItem(null);
    setSheetOpen(true);
  };

  const openEdit = (item: ContentItem) => {
    setEditingItem(item);
    setSheetOpen(true);
  };

  const handleDuplicate = (item: ContentItem) => {
    startTransition(async () => {
      const res = await duplicateContentItemAction(item.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Content item duplicated.");
      }
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteContentItemAction(deleteTarget.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Content item deleted.");
        setDeleteTarget(null);
      }
    });
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-primary" />
            <CardTitle className="text-base">Content</CardTitle>
            <Badge variant="secondary">{items.length}</Badge>
          </div>
          <CardDescription>
            Reels, posts, carousels, and stories for {clientName}. Tap a status
            badge to move it forward.
          </CardDescription>
        </div>

        <Button className="h-11 gap-2" onClick={openAdd}>
          <Plus className="size-4" />
          <span>Add content</span>
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {items.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="filter-status"
                className="text-xs font-medium text-muted-foreground"
              >
                Status
              </label>
              <select
                id="filter-status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | ContentStatus)
                }
                className="flex h-11 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              >
                <option value="all">All statuses ({items.length})</option>
                {CONTENT_STATUSES.map((s) => {
                  const count = items.filter((i) => i.status === s.value).length;
                  return (
                    <option key={s.value} value={s.value}>
                      {s.label} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="filter-type"
                className="text-xs font-medium text-muted-foreground"
              >
                Type
              </label>
              <select
                id="filter-type"
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as "all" | ContentType)
                }
                className="flex h-11 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              >
                <option value="all">All types</option>
                {CONTENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border px-4 py-10 text-center">
            <p className="text-sm font-medium">No content items yet</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              Add your first story, post, reel, or carousel for {clientName}.
            </p>
            <Button className="h-11 gap-2" onClick={openAdd}>
              <Plus className="size-4" />
              <span>Add first content item</span>
            </Button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <p className="text-sm font-medium">No matching content</p>
            <p className="text-xs text-muted-foreground">
              Try clearing one of the filters above.
            </p>
            {hasFilters ? (
              <Button
                variant="outline"
                className="h-11"
                onClick={() => {
                  setStatusFilter("all");
                  setTypeFilter("all");
                }}
              >
                Reset filters
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border">
            {filteredItems.map((item) => {
              const typeConfig = getContentTypeConfig(item.type);
              const TypeIcon = typeConfig.icon;
              const dueLabel = formatDateDDMMYYYY(item.due_date);
              const postLabel = formatDateDDMMYYYY(item.post_date);
              const sentLabel = formatDateDDMMYYYY(item.approval_sent_at);

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start gap-2">
                      <span
                        className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
                        title={typeConfig.label}
                      >
                        <TypeIcon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="text-left text-sm font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {item.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span>{typeConfig.label}</span>
                          {dueLabel ? <span>Due {dueLabel}</span> : null}
                          {postLabel ? <span>Live {postLabel}</span> : null}
                          {sentLabel ? (
                            <span>Sent for approval {sentLabel}</span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                    <ContentStatusBadge itemId={item.id} status={item.status} />

                    <div className="flex items-center gap-1">
                      {item.asset_link ? (
                        <a
                          href={item.asset_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open asset link for ${item.title}`}
                          className={cn(
                            buttonVariants({ variant: "ghost", size: "icon" }),
                            "size-11"
                          )}
                        >
                          <ExternalLink className="size-4" />
                        </a>
                      ) : null}

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={`Actions for ${item.title}`}
                          disabled={isMutating}
                          className={cn(
                            buttonVariants({ variant: "ghost", size: "icon" }),
                            "size-11"
                          )}
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem
                            className="min-h-11 cursor-pointer gap-2"
                            onClick={() => openEdit(item)}
                          >
                            <Pencil className="size-4" />
                            <span>Edit</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="min-h-11 cursor-pointer gap-2"
                            onClick={() => handleDuplicate(item)}
                          >
                            <Copy className="size-4" />
                            <span>Duplicate</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            className="min-h-11 cursor-pointer gap-2"
                            onClick={() => setDeleteTarget(item)}
                          >
                            <Trash2 className="size-4" />
                            <span>Delete</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      <ContentFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        clients={clients}
        item={editingItem}
        defaultClientId={clientId}
      />

      <DeleteContentDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={deleteTarget?.title ?? "this item"}
        isPending={isMutating}
        onConfirm={handleDelete}
      />
    </Card>
  );
}
