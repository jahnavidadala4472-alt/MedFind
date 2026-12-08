import { Card } from './Card';

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[12px] bg-[#0F1733] border border-[#38BDF8]/15 ${className}`}
      aria-hidden="true"
    />
  );
}

export function PharmacyCardSkeleton() {
  return (
    <Card padding="md" aria-hidden="true">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-64 opacity-70" />
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <div className="mt-4 space-y-2">
        <Skeleton className="h-10 w-full opacity-70" />
        <Skeleton className="h-10 w-full opacity-70" />
      </div>
      <div className="mt-4 flex gap-2">
        <Skeleton className="h-11 w-36 rounded-full" />
        <Skeleton className="h-11 w-28 rounded-full opacity-70" />
      </div>
    </Card>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i} padding="sm">
            <Skeleton className="h-3.5 w-24 opacity-70" />
            <Skeleton className="mt-2 h-7 w-16" />
          </Card>
        ))}
      </div>
      <Card padding="md">
        <Skeleton className="h-5 w-52" />
        <div className="mt-4 space-y-2.5">
          <Skeleton className="h-11 w-full opacity-70" />
          <Skeleton className="h-11 w-full opacity-70" />
          <Skeleton className="h-11 w-full opacity-70" />
        </div>
      </Card>
    </div>
  );
}
