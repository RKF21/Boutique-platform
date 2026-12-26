import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { DISPLAY, tone } from "@/lib/design";

// Shown when a slug does not exist OR the operator has hidden the stay from guests.
export default function StayNotFound() {
  return (
    <section className="flex min-h-svh flex-col justify-center px-6 pt-32 pb-24 lg:px-12">
      <p className="text-[0.7rem] tracking-[0.32em] text-bronze uppercase">Stay unavailable</p>
      <h1 className={`${DISPLAY} mt-4 max-w-4xl text-5xl leading-[1.02] font-medium sm:text-7xl lg:text-8xl`}>
        This stay is not available right now.
      </h1>
      <p className={`mt-8 max-w-xl text-lg leading-relaxed ${tone.muted}`}>
        It may have been withdrawn by the house team, or the link may be mistyped. Any reservation you already
        hold is unaffected and still appears in your trips.
      </p>
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Link href="/stays" className={`${buttonVariants({ size: "lg" })} h-11 px-6`}>
          Browse all stays
        </Link>
        <Link href="/trips" className={`${buttonVariants({ variant: "outline", size: "lg" })} h-11 px-6`}>
          Your trips
        </Link>
      </div>
    </section>
  );
}
