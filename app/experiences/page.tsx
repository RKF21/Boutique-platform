import type { Metadata } from "next";
import Link from "next/link";
import { ExperienceExplorer } from "@/components/experiences/experience-explorer";
import { ItineraryPath } from "@/components/experiences/itinerary-path";
import { PageMotion } from "@/components/motion/page-motion";
import { buttonVariants } from "@/components/ui/button";
import { getExperienceCatalog } from "@/lib/data/experience-catalog";
import { DISPLAY, tone } from "@/lib/design";
import { buildDay } from "@/lib/experience-day";

export const metadata: Metadata = {
  title: "Experiences",
  description: "Private chef tables, architectural walks, sunset charters and quiet rituals, arranged by the people who run each stay.",
  alternates: { canonical: "/experiences" },
};

// Same cadence as the home page. Operator edits call revalidatePath("/experiences").
export const revalidate = 300;

export default async function ExperiencesPage() {
  const catalog = await getExperienceCatalog();
  const day = buildDay(catalog);

  return (
    <PageMotion>
      <section data-chapter="obsidian" className="px-6 pt-40 pb-24 lg:px-12 lg:pt-48 lg:pb-32">
        <p className={`text-sm ${tone.muted}`}>{catalog.length} experiences, arranged by the house team</p>
        <h1
          data-split="load"
          className={`${DISPLAY} invisible mt-6 max-w-4xl text-5xl leading-[1.02] font-medium sm:text-7xl lg:text-8xl`}
        >
          The part of the trip you will tell people about.
        </h1>
        <p className={`mt-8 max-w-xl text-lg leading-relaxed ${tone.muted}`}>
          A table set by a private chef, a walk with the architect, a boat at the hour the light turns. Each one is
          priced per guest and can be added while you book a stay.
        </p>
      </section>

      <section data-chapter="forest" className="px-6 pt-20 pb-32 lg:px-12 lg:pt-24">
        {catalog.length === 0 ? (
          <p className={`max-w-md ${tone.muted}`}>New experiences are being prepared. Please check back soon.</p>
        ) : (
          <ExperienceExplorer experiences={catalog} />
        )}
      </section>

      {day.length >= 3 ? (
        <section data-chapter="forest" className="px-6 pt-8 pb-40 lg:px-12">
          <div className="mx-auto max-w-5xl">
            <p className="text-[0.7rem] tracking-[0.32em] text-[color:var(--bronze)] uppercase">One day, composed</p>
            <h2 data-split="scroll" className={`${DISPLAY} invisible mt-4 max-w-2xl text-4xl leading-tight font-medium lg:text-6xl`}>
              Follow the light from morning to night.
            </h2>
            <p className={`mt-6 max-w-xl leading-relaxed ${tone.muted}`}>
              Scroll to draw the route. Each stop is a real experience you can add to a stay.
            </p>
          </div>
          <div className="mt-20">
            <ItineraryPath stops={day} />
          </div>
        </section>
      ) : null}

      <section data-chapter="forest" className="px-6 pb-40 lg:px-12">
        <div className="mx-auto max-w-5xl border-t border-[color:color-mix(in_oklab,var(--ink)_16%,transparent)] pt-16">
          <h2 data-split="scroll" className={`${DISPLAY} invisible max-w-2xl text-4xl leading-tight font-medium lg:text-5xl`}>
            Begin with the stay.
          </h2>
          <p className={`mt-4 max-w-md ${tone.muted}`}>Experiences are added at checkout, with live pricing for your party.</p>
          <Link href="/stays" className={`${buttonVariants({ size: "lg" })} mt-8 h-11 px-6`}>
            Browse stays
          </Link>
        </div>
      </section>
    </PageMotion>
  );
}
