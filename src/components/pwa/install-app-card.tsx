"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CheckCircle2, Download, Share, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function subscribeStandalone(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getStandaloneSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean(nav.standalone)
  );
}

export function InstallAppCard() {
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    () => false
  );
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") {
      toast.success("RiuCRM added to your home screen!");
      setInstallPrompt(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="size-4 text-primary" />
            <CardTitle>Install on phone</CardTitle>
          </div>
          {isStandalone ? (
            <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
              <CheckCircle2 className="size-3" />
              Installed
            </Badge>
          ) : null}
        </div>
        <CardDescription>
          Add RiuCRM to your home screen so it opens full-screen like a native
          app.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 text-sm">
        {installPrompt && !isStandalone ? (
          <Button
            type="button"
            className="h-11 w-full gap-2 sm:w-auto"
            onClick={handleInstallClick}
          >
            <Download className="size-4" />
            <span>Install RiuCRM</span>
          </Button>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border p-3.5">
            <p className="font-semibold text-foreground">Android (Chrome)</p>
            <ol className="mt-1.5 list-inside list-decimal space-y-1 text-xs text-muted-foreground">
              <li>Open this site in Chrome.</li>
              <li>
                Tap the <strong>⋮</strong> menu in the top right.
              </li>
              <li>
                Tap <strong>Add to Home screen</strong> or{" "}
                <strong>Install app</strong>.
              </li>
            </ol>
          </div>

          <div className="rounded-xl border border-border p-3.5">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              iPhone / iPad (Safari)
              <Share className="size-3.5 text-muted-foreground" />
            </p>
            <ol className="mt-1.5 list-inside list-decimal space-y-1 text-xs text-muted-foreground">
              <li>Open this site in Safari (not Chrome).</li>
              <li>
                Tap the <strong>Share</strong> icon at the bottom.
              </li>
              <li>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </li>
            </ol>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
