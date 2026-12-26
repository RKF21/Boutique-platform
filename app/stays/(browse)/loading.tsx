import { Skeleton } from "@/components/ui/skeleton";

export default function StaysLoading() {
  return (
    <div className="px-6 pt-40 pb-24 lg:px-12" aria-busy="true" aria-label="Loading stays">
      <Skeleton className="h-14 w-full max-w-2xl" />
      <Skeleton className="mt-6 h-5 w-full max-w-md" />
      <div className="mt-20 grid gap-10 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i}>
            <Skeleton className="aspect-[5/6] w-full" />
            <Skeleton className="mt-5 h-7 w-2/3" />
            <Skeleton className="mt-3 h-4 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
