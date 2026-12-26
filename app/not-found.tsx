import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { DISPLAY, tone } from "@/lib/design";

// Next.js sends a 404 status and a noindex tag for this page automatically.
export default function NotFound() {
  return (
    <section className="flex min-h-svh flex-col justify-center px-6 pt-32 pb-24 lg:px-12">
      <p className="text-[0.7rem] tracking-[0.32em] text-bronze uppercase">Error 404</p>
      <h1 className={`${DISPLAY} mt-4 max-w-4xl text-5xl leading-[1.02] font-medium sm:text-7xl lg:text-8xl`}>
        This page has left the building.
      </h1>
      <p className={`mt-8 max-w-xl text-lg leading-relaxed ${tone.muted}`}>
        The link may be old, or the page may have moved. The stays and experiences are all still here.
      </p>
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Link href="/stays" className={`${buttonVariants({ size: "lg" })} h-11 px-6`}>
          Browse stays
        </Link>
        <Link href="/experiences" className={`${buttonVariants({ variant: "outline", size: "lg" })} h-11 px-6`}>
          See experiences
        </Link>
        <Link href="/" className={`${buttonVariants({ variant: "ghost", size: "lg" })} h-11 px-6`}>
          Back to home
        </Link>
      </div>
    </section>
  );
}
