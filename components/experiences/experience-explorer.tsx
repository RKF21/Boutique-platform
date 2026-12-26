"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Flip, ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";
import { SafeImage } from "@/components/stays/safe-image";
import { TabPill, type Tab } from "@/components/stays/tab-pill";
import type { CatalogExperience } from "@/lib/data/experience-catalog";
import { DISPLAY, tone } from "@/lib/design";
import { EXPERIENCE_LABEL, formatDuration, formatMoney } from "@/lib/format";

type Filter = "ALL" | CatalogExperience["category"];

/**
 * Category filter with the same Flip choreography as /stays: capture the state, change React
 * state, then Flip.from inside useGSAP so cards glide to their new cells instead of snapping.
 * Cards that do not match are display:none (the `hidden` class), which Flip treats as leaving.
 */
export function ExperienceExplorer({ experiences }: { experiences: CatalogExperience[] }) {
  const [filter, setFilter] = useState<Filter>("ALL");
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLUListElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);

  const tabs = useMemo<Tab[]>(() => {
    const counts = new Map<string, number>();
    for (const e of experiences) counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
    const present = (Object.keys(EXPERIENCE_LABEL) as CatalogExperience["category"][]).filter((c) => counts.has(c));
    return [
      { value: "ALL", label: "All experiences", short: "All", count: experiences.length },
      ...present.map((c) => ({ value: c, label: EXPERIENCE_LABEL[c], count: counts.get(c) ?? 0 })),
    ];
  }, [experiences]);

  const change = (next: string) => {
    if (gridRef.current) {
      flipState.current = Flip.getState(gridRef.current.querySelectorAll("[data-flip-id]"));
    }
    setFilter(next as Filter);
  };

  useGSAP(
    () => {
      const grid = gridRef.current;
      const state = flipState.current;
      flipState.current = null;
      if (!grid || !state) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      Flip.from(state, {
        duration: 0.8,
        ease: "power3.inOut",
        absolute: true,
        stagger: 0.035,
        onEnter: (els) =>
          gsap.fromTo(els, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.6, delay: 0.25, ease: "power2.out" }),
        onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.94, duration: 0.4, ease: "power2.in" }),
        onComplete: () => {
          gsap.set(grid.querySelectorAll("[data-flip-id]"), { clearProps: "opacity,transform" });
          ScrollTrigger.refresh();
        },
      });
    },
    { scope: rootRef, dependencies: [filter], revertOnUpdate: false },
  );

  const visible = filter === "ALL" ? experiences.length : experiences.filter((e) => e.category === filter).length;

  return (
    <div ref={rootRef}>
      <div className="max-w-full overflow-x-auto">
        <TabPill tabs={tabs} value={filter} onChange={change} label="Experience category" />
      </div>

      <p className={`mt-8 text-sm ${tone.muted}`} aria-live="polite">
        {visible} {visible === 1 ? "experience" : "experiences"}
      </p>

      <ul ref={gridRef} className="mt-6 grid gap-x-10 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
        {experiences.map((experience) => {
          const hidden = filter !== "ALL" && experience.category !== filter;
          return (
            <li key={experience.id} data-flip-id={experience.id} className={hidden ? "hidden" : undefined}>
              <article className="group">
                <div className={`relative aspect-[4/5] overflow-hidden rounded-sm ${tone.wash}`}>
                  <SafeImage
                    src={experience.image}
                    alt={experience.title}
                    sizes="(min-width: 1024px) 28vw, (min-width: 640px) 45vw, 100vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                </div>
                <p className={`mt-5 text-sm ${tone.muted}`}>
                  {EXPERIENCE_LABEL[experience.category]}, {experience.destination}
                </p>
                <h3 className={`${DISPLAY} mt-1 text-3xl leading-tight font-medium`}>{experience.title}</h3>
                <p className={`mt-2 leading-relaxed ${tone.muted}`}>{experience.summary}</p>
                <p className="mt-3 text-sm">
                  <span className="font-medium">{formatMoney(experience.pricePerGuestCents)}</span> per guest
                  <span className={tone.muted}>
                    , {formatDuration(experience.durationMinutes)}, up to {experience.maxGuests}
                  </span>
                </p>
                {experience.stays.length > 0 ? (
                  <p className={`mt-3 text-sm ${tone.muted}`}>
                    Add it at{" "}
                    {experience.stays.map((stay, index) => (
                      <span key={stay.slug}>
                        {index > 0 ? ", " : ""}
                        <Link href={`/stays/${stay.slug}`} className="text-[color:var(--ink)] underline underline-offset-4 hover:opacity-70">
                          {stay.name}
                        </Link>
                      </span>
                    ))}
                  </p>
                ) : null}
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
