export default function MoneyLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-8 w-32 animate-pulse rounded bg-muted" />
          <div className="h-4 w-64 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-11 w-36 animate-pulse rounded bg-muted" />
      </div>
      <div className="grid gap-3 sm:max-w-lg sm:grid-cols-2">
        <div className="h-11 animate-pulse rounded bg-muted" />
        <div className="h-11 animate-pulse rounded bg-muted" />
      </div>
      <div className="h-64 w-full animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
