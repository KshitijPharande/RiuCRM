"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, Shield } from "lucide-react";
import type { ParsedQuickAdd } from "@/app/actions/ai";
import { AiQuickAddSheet } from "@/components/ai/ai-quick-add-sheet";
import { HorizonWidget } from "@/components/ai/horizon-widget";
import { LogoutButton } from "@/components/auth/logout-button";
import {
  ContentFormSheet,
  type ClientOption,
} from "@/components/content/content-form-sheet";
import { NAV_ITEMS } from "@/components/nav/nav-items";
import { QuickAddMenu } from "@/components/nav/quick-add-menu";
import {
  SessionReminderToast,
  type SessionReminderSummary,
} from "@/components/reminders/session-reminder-toast";
import { TaskFormSheet } from "@/components/tasks/task-form-sheet";
import { KshitijNoteSheet } from "@/components/wrap-up/kshitij-note-sheet";
import { cn } from "@/lib/utils";

type AppShellProps = {
  userId: string;
  businessName: string;
  userEmail: string;
  isAdmin?: boolean;
  customLoveNotes?: string | null;
  clients: ClientOption[];
  navBadges?: Record<string, number>;
  reminderSummary?: SessionReminderSummary;
  children: React.ReactNode;
};

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
  userId,
  businessName,
  userEmail,
  isAdmin = false,
  customLoveNotes,
  clients,
  navBadges = {},
  reminderSummary,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [aiSheetOpen, setAiSheetOpen] = useState(false);
  const [contentSheetOpen, setContentSheetOpen] = useState(false);
  const [taskSheetOpen, setTaskSheetOpen] = useState(false);
  const [noteSheetOpen, setNoteSheetOpen] = useState(false);
  const [contentPrefill, setContentPrefill] =
    useState<Partial<ParsedQuickAdd> | null>(null);
  const [taskPrefill, setTaskPrefill] =
    useState<Partial<ParsedQuickAdd> | null>(null);

  const routeClientId = pathname.startsWith("/clients/")
    ? pathname.split("/")[2]
    : undefined;
  const defaultClientId =
    routeClientId && clients.some((c) => c.id === routeClientId)
      ? routeClientId
      : undefined;

  const handleAddInvoice = () => {
    router.push(
      defaultClientId ? `/money/new?client=${defaultClientId}` : "/money/new"
    );
  };

  return (
    <div className="flex min-h-dvh w-full bg-background">
      {/* Desktop / Laptop Left Sidebar */}
      <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:border-r md:border-sidebar-border md:bg-sidebar">
        <div className="flex h-full flex-col justify-between p-4">
          <div className="space-y-5">
            <div className="px-2 pt-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                RiuCRM
              </p>
              <p className="mt-0.5 truncate text-sm font-medium text-sidebar-foreground">
                {businessName}
              </p>
            </div>

            <QuickAddMenu
              variant="sidebar"
              onAddAi={() => setAiSheetOpen(true)}
              onAddContent={() => {
                setContentPrefill(null);
                setContentSheetOpen(true);
              }}
              onAddTask={() => {
                setTaskPrefill(null);
                setTaskSheetOpen(true);
              }}
              onAddInvoice={handleAddInvoice}
            />

            <nav aria-label="Main navigation" className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href);
                const badgeCount = navBadges[item.href] ?? 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground"
                        : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="size-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {badgeCount > 0 ? (
                      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
                        {badgeCount > 99 ? "99+" : badgeCount}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 border-t border-sidebar-border pt-4">
            {isAdmin ? (
              <Link
                href="/admin"
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                  pathname === "/admin"
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                <Shield className="size-3.5 shrink-0" />
                <span>Admin Insights</span>
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => setNoteSheetOpen(true)}
              className="flex w-full items-center gap-2 rounded-lg border border-primary/20 bg-primary/8 px-3 py-2 text-left text-xs font-medium text-primary transition-colors hover:bg-primary/15"
            >
              <Heart className="size-3.5 shrink-0 fill-primary/25 text-primary" />
              <span className="truncate">Note from Kshitij</span>
            </button>
            <p className="truncate px-1 text-xs text-muted-foreground">
              {userEmail}
            </p>
            <LogoutButton className="w-full justify-start" />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between border-b border-border bg-background/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              RiuCRM
            </p>
            <p className="truncate text-sm font-medium text-foreground">
              {businessName}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {isAdmin ? (
              <Link
                href="/admin"
                aria-label="Admin Insights"
                className="flex h-9 items-center gap-1 rounded-full border border-border bg-card px-2 text-[11px] font-medium text-foreground"
              >
                <Shield className="size-3.5 text-primary" />
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => setNoteSheetOpen(true)}
              aria-label="Open little note from Kshitij"
              title="Note from Kshitij"
              className="flex h-9 items-center gap-1 rounded-full border border-primary/20 bg-primary/8 px-2.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary/15"
            >
              <Heart className="size-3.5 fill-primary/25 text-primary" />
              <span>Note</span>
            </button>
            <Link
              href="/settings"
              className="flex h-11 items-center rounded-md px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Account
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 overflow-x-hidden px-4 py-5 pb-28 sm:px-6 md:py-8 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Floating Quick-Add Button */}
      <QuickAddMenu
        variant="mobile-fab"
        onAddAi={() => setAiSheetOpen(true)}
        onAddContent={() => {
          setContentPrefill(null);
          setContentSheetOpen(true);
        }}
        onAddTask={() => {
          setTaskPrefill(null);
          setTaskSheetOpen(true);
        }}
        onAddInvoice={handleAddInvoice}
      />

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(pathname, item.href);
          const badgeCount = navBadges[item.href] ?? 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors",
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="relative">
                <Icon className="size-5 shrink-0" />
                {badgeCount > 0 ? (
                  <span className="absolute -top-1.5 -right-2.5 inline-flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 py-0.5 text-[9px] font-bold leading-none text-white">
                    {badgeCount > 99 ? "99+" : badgeCount}
                  </span>
                ) : null}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {reminderSummary ? (
        <SessionReminderToast summary={reminderSummary} />
      ) : null}

      {/* Global AI Quick Add Sheet */}
      <AiQuickAddSheet
        open={aiSheetOpen}
        onOpenChange={setAiSheetOpen}
        clients={clients}
        defaultClientId={defaultClientId}
        onReviewContent={(parsed) => {
          setContentPrefill(parsed);
          setContentSheetOpen(true);
        }}
        onReviewTask={(parsed) => {
          setTaskPrefill(parsed);
          setTaskSheetOpen(true);
        }}
      />

      {/* Global Content Quick Add Sheet */}
      <ContentFormSheet
        open={contentSheetOpen}
        onOpenChange={setContentSheetOpen}
        clients={clients}
        defaultClientId={defaultClientId}
        prefill={contentPrefill}
      />

      {/* Global Task Quick Add Sheet */}
      <TaskFormSheet
        open={taskSheetOpen}
        onOpenChange={setTaskSheetOpen}
        clients={clients}
        defaultClientId={defaultClientId}
        prefill={taskPrefill}
      />

      {/* Little Note from Kshitij Sheet */}
      <KshitijNoteSheet
        open={noteSheetOpen}
        onOpenChange={setNoteSheetOpen}
        customLoveNotes={customLoveNotes}
      />

      {/* Floating Horizon AI Assistant */}
      <HorizonWidget
        userId={userId}
        clients={clients}
        defaultClientId={defaultClientId}
        onReviewContent={(parsed) => {
          setContentPrefill(parsed);
          setContentSheetOpen(true);
        }}
        onReviewTask={(parsed) => {
          setTaskPrefill(parsed);
          setTaskSheetOpen(true);
        }}
      />
    </div>
  );
}
