import { Skeleton } from "@/components/ui/skeleton";

export default function TripsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading your trips">
      <div className="px-6 pt-36 pb-16 md:px-12 lg:pt-44">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-6 h-16 w-full max-w-3xl sm:h-24" />
        <Skeleton className="mt-8 h-5 w-56" />
      </div>
      <div className="mx-auto max-w-6xl px-6 pt-16 pb-32 md:px-12">
        <Skeleton className="h-10 w-48" />
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="mt-8 grid gap-6 md:grid-cols-[18rem_1fr]">
            <Skeleton className="aspect-[4/3] w-full" />
            <div className="space-y-4">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-full max-w-md" />
              <Skeleton className="h-11 w-40" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
