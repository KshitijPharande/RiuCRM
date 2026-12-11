import { Suspense } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

function AuthCardSkeleton() {
  return (
    <Card className="w-full max-w-md animate-pulse">
      <CardHeader className="space-y-2">
        <div className="mx-auto h-4 w-16 rounded bg-muted" />
        <div className="mx-auto h-7 w-40 rounded bg-muted" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-11 w-full rounded bg-muted" />
        <div className="h-11 w-full rounded bg-muted" />
        <div className="h-11 w-full rounded bg-muted" />
      </CardContent>
    </Card>
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-muted/30 px-4 py-8">
      <Suspense fallback={<AuthCardSkeleton />}>{children}</Suspense>
    </main>
  );
}

