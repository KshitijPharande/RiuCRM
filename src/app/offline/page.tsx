"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-muted/30 px-4 py-8">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <WifiOff className="size-6" />
          </div>
          <CardTitle className="text-xl">You&apos;re offline</CardTitle>
          <CardDescription>
            RiuCRM needs an internet connection to load your latest clients,
            content schedule, and invoices safely.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            className="h-11 w-full gap-2"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="size-4" />
            <span>Try again</span>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
