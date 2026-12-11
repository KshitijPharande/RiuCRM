export default function InvoiceDetailLoading() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="h-11 w-32 animate-pulse rounded bg-muted" />
        <div className="flex gap-2">
          <div className="h-11 w-28 animate-pulse rounded bg-muted" />
          <div className="h-11 w-32 animate-pulse rounded bg-muted" />
        </div>
      </div>
      <div className="h-[520px] w-full animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
