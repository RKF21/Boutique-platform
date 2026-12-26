import { Skeleton } from "@/components/ui/skeleton";

export default function ExperiencesLoading() {
  return (
    <div className="px-6 pt-40 pb-24 lg:px-12" aria-busy="true" aria-label="Loading experiences">
      <Skeleton className="h-4 w-64" />
      <Skeleton className="mt-6 h-16 w-full max-w-3xl sm:h-24" />
      <Skeleton className="mt-8 h-5 w-full max-w-md" />
      <Skeleton className="mt-16 h-11 w-full max-w-lg rounded-full" />
      <div className="mt-12 grid gap-10 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i}>
            <Skeleton className="aspect-[4/3] w-full" />
            <Skeleton className="mt-5 h-6 w-3/4" />
            <Skeleton className="mt-3 h-4 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
