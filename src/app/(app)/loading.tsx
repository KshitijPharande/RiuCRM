export default function TodayLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="h-3.5 w-36 animate-pulse rounded bg-muted" />
          <div className="h-8 w-52 animate-pulse rounded bg-muted" />
          <div className="h-4 w-44 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-11 w-32 animate-pulse rounded bg-muted" />
      </div>
      <div className="h-16 w-full animate-pulse rounded-xl bg-muted" />
      <div className="space-y-2">
        <div className="h-4 w-28 animate-pulse rounded bg-muted" />
        <div className="h-20 w-full animate-pulse rounded-xl bg-muted" />
        <div className="h-20 w-full animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}
