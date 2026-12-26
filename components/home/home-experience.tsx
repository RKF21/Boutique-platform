"use client";

import Link from "next/link";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import "@/lib/gsap";
import type { ExperienceCard } from "@/lib/data/experiences";
import type { StayCard } from "@/lib/data/properties";
import { DISPLAY, tone } from "@/lib/design";
import {
  CATEGORY_LABEL,
  EXPERIENCE_LABEL,
  formatDuration,
  formatMoney,
  formatRating,
} from "@/lib/format";
import { bindChapters, bindReveals } from "@/lib/motion";
import { SafeImage } from "@/components/stays/safe-image";

type Props = {
  stays: StayCard[];
  experiences: ExperienceCard[];
};

const pad = (n: number) => String(n).padStart(2, "0");

export function HomeExperience({ stays, experiences }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLUListElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          desktop: "(min-width: 1024px)",
        },
        (ctx) => {
          const motion = Boolean(ctx.conditions?.motion);
          const desktop = Boolean(ctx.conditions?.desktop);

          bindReveals(root, motion);

          // Pinned horizontal rail: desktop with motion allowed only. Everywhere else the rail
          // stays a native, swipeable, scroll-snapping row (no scroll trap, no overflow).
          const rail = railRef.current;
          const viewport = viewportRef.current;
          const track = trackRef.current;
          if (motion && desktop && rail && viewport && track) {
            const distance = () => Math.max(0, track.scrollWidth - viewport.clientWidth);

            if (distance() > 24) {
              viewport.scrollLeft = 0;
              gsap.set(viewport, { overflowX: "hidden", scrollSnapType: "none" });

              const setBar = barRef.current ? gsap.quickSetter(barRef.current, "scaleX") : null;
              const lastIndex = Math.max(1, stays.length - 1);

              const slide = gsap.to(track, {
                x: () => -distance(),
                ease: "none",
                scrollTrigger: {
                  trigger: rail,
                  start: "top top",
                  end: () => `+=${distance()}`,
                  pin: true,
                  scrub: 0.8,
                  anticipatePin: 1,
                  invalidateOnRefresh: true,
                  onUpdate: (self) => {
                    setBar?.(self.progress);
                    if (countRef.current) {
                      const active = Math.min(stays.length, Math.round(self.progress * lastIndex) + 1);
                      countRef.current.textContent = pad(active);
                    }
                  },
                },
              });

              gsap.utils.toArray<HTMLElement>("[data-rail-card]", track).forEach((card) => {
                const inner = card.querySelector<HTMLElement>("[data-rail-image]");
                if (!inner) return;
                gsap.fromTo(
                  inner,
                  { xPercent: -8 },
                  {
                    xPercent: 8,
                    ease: "none",
                    scrollTrigger: {
                      trigger: card,
                      containerAnimation: slide,
                      start: "left right",
                      end: "right left",
                      scrub: true,
                    },
                  },
                );
              });
            }
          }

          // Create the chapter triggers LAST so they are measured after the pin spacer exists.
          const unbind = bindChapters(root, motion);
          const refresh = () => ScrollTrigger.refresh();
          // Images and fonts change layout height; re-measure once everything has loaded.
          window.addEventListener("load", refresh);

          return () => {
            window.removeEventListener("load", refresh);
            unbind();
          };
        },
      );
    },
    { scope: rootRef },
  );

  const lead = stays[0];

  return (
    <div ref={rootRef}>
      {/* Chapter 1: obsidian. Opening. */}
      <section
        data-chapter="obsidian"
        className="flex min-h-svh flex-col justify-end px-6 pt-40 pb-16 lg:px-12 lg:pb-24"
      >
        <p className={`text-sm ${tone.muted}`}>Solenne, boutique stays and private experiences</p>
        <h1
          data-split="load"
          className={`${DISPLAY} invisible mt-6 max-w-5xl text-6xl leading-[0.98] font-medium sm:text-8xl lg:text-[9rem]`}
        >
          Stay somewhere that stays with you.
        </h1>
        <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-6">
          <p className={`max-w-md text-lg leading-relaxed ${tone.muted}`}>
            A short list of architectural villas, quiet hotels and intimate resorts, each paired with
            the people and places that make it worth the journey.
          </p>
          <Link
            href="/stays"
            className="rounded-full bg-[color:var(--ink)] px-7 py-3.5 text-sm font-medium text-[color:var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--bronze)]"
          >
            Browse all stays
          </Link>
        </div>
      </section>

      {/* Opening statement with a scrubbed architectural frame. */}
      <section
        data-chapter="obsidian"
        className="grid items-center gap-14 px-6 py-24 lg:grid-cols-12 lg:gap-10 lg:px-12 lg:py-40"
      >
        <p
          data-split="scroll"
          className={`${DISPLAY} invisible text-4xl leading-[1.12] font-medium sm:text-5xl lg:col-span-6 lg:text-6xl`}
        >
          We list fewer places and know each one well. Every house here has been visited, slept in and
          argued over before it reached you.
        </p>
        {lead && (
          <div className="lg:col-span-5 lg:col-start-8">
            <div data-clip="scrub" className="relative aspect-[4/5] overflow-hidden">
              <div data-parallax className="absolute inset-x-0 -inset-y-[8%]">
                <SafeImage
                  src={lead.heroImage}
                  alt={`${lead.name} in ${lead.destination}`}
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover"
                />
              </div>
            </div>
            <p className={`mt-4 text-sm ${tone.muted}`}>
              {lead.name}, {lead.destination}
            </p>
          </div>
        )}
      </section>

      {/* Chapter 2: travertine stone. The collection, pinned and scrubbed on desktop. */}
      <section data-chapter="stone" aria-labelledby="collection-heading">
        <div ref={railRef} className="flex flex-col justify-center py-24 lg:h-svh lg:py-0">
          <div className="flex items-end justify-between gap-8 px-6 lg:px-12">
            <div>
              <h2
                id="collection-heading"
                data-split="scroll"
                className={`${DISPLAY} invisible text-5xl leading-none font-medium lg:text-7xl`}
              >
                The signature collection
              </h2>
              <p className={`mt-5 max-w-md ${tone.muted}`}>
                Featured stays across hotels, villas and resorts, chosen for how they are built and
                how they feel to stay in.
              </p>
            </div>
            {stays.length > 0 && (
              <p className="hidden shrink-0 text-sm lg:block" aria-hidden="true">
                <span ref={countRef} className={`${DISPLAY} text-4xl`}>
                  01
                </span>
                <span className={tone.muted}> of {pad(stays.length)}</span>
              </p>
            )}
          </div>

          <div
            ref={viewportRef}
            className="mt-10 snap-x snap-mandatory overflow-x-auto pb-4 [scrollbar-width:none] lg:mt-14 lg:pb-0 [&::-webkit-scrollbar]:hidden"
          >
            <ul ref={trackRef} className="flex w-max gap-6 px-6 lg:gap-10 lg:px-12">
              {stays.map((stay) => (
                <li
                  key={stay.id}
                  data-rail-card
                  className="w-[78vw] shrink-0 snap-start sm:w-[52vw] lg:w-[30vw]"
                >
                  <Link
                    href={`/stays/${stay.slug}`}
                    className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--bronze)]"
                  >
                    <div className={`relative aspect-[4/5] overflow-hidden rounded-sm ${tone.wash}`}>
                      <div data-rail-image className="absolute inset-y-0 -left-[10%] w-[120%]">
                        <SafeImage
                          src={stay.heroImage}
                          alt={`${stay.name} in ${stay.destination}`}
                          sizes="(min-width: 1024px) 36vw, (min-width: 640px) 52vw, 78vw"
                          className="object-cover"
                        />
                      </div>
                    </div>
                    <div className="mt-5 flex items-baseline justify-between gap-4">
                      <h3 className={`${DISPLAY} text-3xl leading-tight font-medium`}>{stay.name}</h3>
                      {stay.ratingCount > 0 && (
                        <span className="shrink-0 text-sm">★ {formatRating(stay.ratingAvg)}</span>
                      )}
                    </div>
                    <p className={`mt-1 text-sm ${tone.muted}`}>
                      {CATEGORY_LABEL[stay.category]} in {stay.destination}, {stay.country}
                    </p>
                    <p className="mt-2 text-sm">
                      {formatMoney(stay.nightlyRateCents)}
                      <span className={tone.muted}> a night</span>
                    </p>
                  </Link>
                </li>
              ))}
              <li className="flex w-[60vw] shrink-0 snap-start items-center sm:w-[32vw] lg:w-[22vw]">
                <Link
                  href="/stays"
                  className={`${DISPLAY} text-3xl leading-tight underline decoration-[color:var(--bronze)] underline-offset-8 lg:text-4xl`}
                >
                  See every stay
                </Link>
              </li>
            </ul>
          </div>

          <div className="mt-10 hidden px-12 lg:block" aria-hidden="true">
            <div className={`h-px w-full ${tone.wash}`}>
              <div
                ref={barRef}
                className="h-px origin-left bg-[color:var(--bronze)]"
                style={{ transform: "scaleX(0)" }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 3: forest slate. Experiences. */}
      <section data-chapter="forest" className="px-6 py-28 lg:px-12 lg:py-44">
        <h2
          data-split="scroll"
          className={`${DISPLAY} invisible max-w-4xl text-5xl leading-[1.02] font-medium lg:text-7xl`}
        >
          What happens after you arrive
        </h2>
        <p className={`mt-6 max-w-xl text-lg leading-relaxed ${tone.muted}`}>
          Every stay can be paired with experiences arranged by the people who run it, priced per guest
          and added when you book.
        </p>

        <ul className="mt-20 space-y-24 lg:mt-28 lg:space-y-40">
          {experiences.map((exp, i) => (
            <li key={exp.id} className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
              <div
                data-clip="scrub"
                className={`relative aspect-[4/3] overflow-hidden lg:col-span-7 ${
                  i % 2 === 1 ? "lg:order-2 lg:col-start-6" : ""
                }`}
              >
                <div data-parallax className="absolute inset-x-0 -inset-y-[8%]">
                  <SafeImage
                    src={exp.image}
                    alt={exp.title}
                    sizes="(min-width: 1024px) 58vw, 100vw"
                    className="object-cover"
                  />
                </div>
              </div>
              <div className={`lg:col-span-4 ${i % 2 === 1 ? "lg:order-1 lg:col-start-1" : "lg:col-start-9"}`}>
                <p className={`text-sm ${tone.muted}`}>
                  {EXPERIENCE_LABEL[exp.category]} in {exp.destination}
                </p>
                <h3 className={`${DISPLAY} mt-3 text-3xl leading-tight font-medium lg:text-4xl`}>
                  {exp.title}
                </h3>
                <p className={`mt-4 leading-relaxed ${tone.muted}`}>{exp.summary}</p>
                <p className="mt-5 text-sm">
                  {formatMoney(exp.pricePerGuestCents)} per guest
                  <span className={tone.muted}>, {formatDuration(exp.durationMinutes)}</span>
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className={`mt-32 border-t pt-16 lg:mt-48 ${tone.line}`}>
          <p
            data-split="scroll"
            className={`${DISPLAY} invisible max-w-3xl text-4xl leading-[1.08] font-medium lg:text-6xl`}
          >
            Choose the place first. The rest follows.
          </p>
          <Link
            href="/stays"
            className="mt-10 inline-block rounded-full bg-[color:var(--ink)] px-7 py-3.5 text-sm font-medium text-[color:var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--bronze)]"
          >
            Browse all stays
          </Link>
        </div>
      </section>
    </div>
  );
}
