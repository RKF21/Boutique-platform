import { Skeleton } from "@/components/ui/skeleton";

export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Loading the operator console">
      <div className="px-6 pt-36 pb-14 md:px-12 lg:pt-44">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="mt-6 h-16 w-full max-w-3xl sm:h-24" />
        <Skeleton className="mt-8 h-5 w-full max-w-md" />
      </div>
      <div className="mx-auto max-w-7xl px-6 pt-16 pb-32 md:px-12">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
        <Skeleton className="mt-16 h-11 w-full max-w-sm rounded-full" />
        <Skeleton className="mt-8 h-96 w-full" />
      </div>
    </div>
  );
}
