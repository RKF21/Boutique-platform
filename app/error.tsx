"use client";

import Link from "next/link";
import { useEffect } from "react";
import { buttonVariants, Button } from "@/components/ui/button";
import { DISPLAY, tone } from "@/lib/design";

/**
 * Catches anything a page throws while rendering. The root layout (header, smooth scroll) stays
 * mounted, so the visitor keeps their navigation. In this Next.js version `retry()` re-fetches the
 * segment (the right call for a database hiccup); `reset()` would only re-render stale output.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  // Server Component errors arrive with a digest that matches the server log line.
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="flex min-h-svh flex-col justify-center px-6 pt-32 pb-24 lg:px-12">
      <p className="text-[0.7rem] tracking-[0.32em] text-bronze uppercase">Something went wrong</p>
      <h1 className={`${DISPLAY} mt-4 max-w-4xl text-5xl leading-[1.02] font-medium sm:text-7xl lg:text-8xl`}>
        That did not go to plan.
      </h1>
      <p className={`mt-8 max-w-xl text-lg leading-relaxed ${tone.muted}`}>
        The page hit an unexpected problem. If you were in the middle of a reservation, check your trips before
        trying again, so you can see whether it went through.
      </p>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Button size="lg" className="h-11 px-6" onClick={() => retry()}>
          Try again
        </Button>
        <Link href="/trips" className={`${buttonVariants({ variant: "outline", size: "lg" })} h-11 px-6`}>
          Your trips
        </Link>
        <Link href="/" className={`${buttonVariants({ variant: "ghost", size: "lg" })} h-11 px-6`}>
          Back to home
        </Link>
      </div>

      {digest ? <p className={`mt-12 font-mono text-xs ${tone.faint}`}>Reference {digest}</p> : null}
    </section>
  );
}
