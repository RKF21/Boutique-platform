import { Skeleton } from "@/components/ui/skeleton";

export default function BookingLoading() {
  return (
    <div className="mx-auto max-w-6xl px-6 pt-32 pb-24 md:px-12" aria-busy="true" aria-label="Loading your reservation">
      <Skeleton className="h-3 w-56" />
      <Skeleton className="mt-6 h-16 w-full max-w-2xl sm:h-24" />
      <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-16">
        <div>
          <Skeleton className="aspect-[16/9] w-full" />
          <Skeleton className="mt-8 h-10 w-2/3" />
          <Skeleton className="mt-3 h-4 w-1/3" />
          <div className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    </div>
  );
}
