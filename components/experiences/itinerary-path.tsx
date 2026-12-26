"use client";

import { useRef } from "react";
import Link from "next/link";
import { gsap, useGSAP } from "@/lib/gsap";
import type { DayStop } from "@/lib/experience-day";
import { DISPLAY, tone } from "@/lib/design";
import { EXPERIENCE_LABEL } from "@/lib/format";

/**
 * Builds one smooth route through every stop. Coordinates are percentages of the track
 * (viewBox 0 0 100 100, stretched to the track's real size), nodes alternate left and right,
 * and every curve meets a node with a vertical tangent so the line never kinks.
 */
function nodePositions(count: number): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, i) => ({ x: i % 2 === 0 ? 70 : 30, y: ((i + 0.5) / count) * 100 }));
}

function routePath(points: { x: number; y: number }[]): string {
  const first = points[0]!;
  let d = `M50 0 C50 ${first.y / 2} ${first.x} ${first.y / 2} ${first.x} ${first.y}`;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const mid = (a.y + b.y) / 2;
    d += ` C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.y}`;
  }
  const last = points[points.length - 1]!;
  const tail = (last.y + 100) / 2;
  return `${d} C${last.x} ${tail} 50 ${tail} 50 100`;
}

const BASE_STROKE = "color-mix(in oklab, var(--ink) 20%, transparent)";

export function ItineraryPath({ stops }: { stops: DayStop[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const desktopRef = useRef<SVGPathElement>(null);
  const mobileRef = useRef<SVGPathElement>(null);

  const points = nodePositions(stops.length);
  const route = routePath(points);

  useGSAP(
    () => {
      const track = trackRef.current;
      if (!track) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          desktop: "(min-width: 768px)",
          mobile: "(max-width: 767px)",
          reduce: "(prefers-reduced-motion: reduce)",
        },
        (ctx) => {
          const { desktop, reduce } = ctx.conditions as { desktop: boolean; reduce: boolean };
          // Only the visible variant is drawn: DrawSVG cannot measure a display:none path.
          const path = desktop ? desktopRef.current : mobileRef.current;
          const dots = gsap.utils.toArray<HTMLElement>("[data-dot]", track);
          const cards = gsap.utils.toArray<HTMLElement>("[data-card]", track);
          if (!path) return;

          if (reduce) {
            gsap.set(path, { drawSVG: "100%" });
            return;
          }

          // The route draws exactly as fast as the reader scrolls, in both directions.
          gsap.fromTo(
            path,
            { drawSVG: "0%" },
            {
              drawSVG: "100%",
              ease: "none",
              scrollTrigger: { trigger: track, start: "top 62%", end: "bottom 70%", scrub: 0.6 },
            },
          );

          dots.forEach((dot) => {
            gsap.fromTo(
              dot,
              { scale: 0 },
              {
                scale: 1,
                duration: 0.6,
                ease: "back.out(2.4)",
                scrollTrigger: { trigger: dot, start: "top 68%", toggleActions: "play none none reverse" },
              },
            );
          });

          cards.forEach((card) => {
            gsap.fromTo(
              card,
              { clipPath: "inset(0% 0% 100% 0%)" },
              {
                clipPath: "inset(0% 0% 0% 0%)",
                duration: 1,
                ease: "expo.out",
                scrollTrigger: { trigger: card, start: "top 74%", toggleActions: "play none none reverse" },
              },
            );
          });
        },
      );
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef}>
      {/* 21rem per stop on every screen. The old fixed 70rem gave a phone only 280px per stop, which
          is barely a card's height, so one longer experience summary would have overlapped the next. */}
      <div
        ref={trackRef}
        style={{ "--stops": stops.length } as React.CSSProperties}
        className="relative mx-auto h-[calc(var(--stops)*21rem)] max-w-5xl"
      >
        {/* Desktop route: the winding line. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 hidden h-full w-full overflow-visible md:block"
        >
          <path d={route} fill="none" stroke={BASE_STROKE} strokeWidth={1.5} strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
          <path
            ref={desktopRef}
            d={route}
            fill="none"
            stroke="var(--bronze)"
            strokeWidth={2}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Mobile route: a straight spine on the left. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute top-0 left-5 h-full w-4 -translate-x-1/2 overflow-visible md:hidden"
        >
          <path d="M50 0 L50 100" fill="none" stroke={BASE_STROKE} strokeWidth={1.5} strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
          <path
            ref={mobileRef}
            d="M50 0 L50 100"
            fill="none"
            stroke="var(--bronze)"
            strokeWidth={2}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <ol className="contents">
          {stops.map((stop, i) => {
            const point = points[i]!;
            const toLeft = point.x > 50;
            const style = { "--x": `${point.x}%`, top: `${point.y}%` } as React.CSSProperties;
            return (
              <li key={stop.slot} className="contents">
                <span
                  data-dot
                  aria-hidden="true"
                  style={style}
                  className="absolute left-5 z-10 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[color:var(--surface)] bg-[color:var(--bronze)] ring-1 ring-[color:var(--bronze)] md:left-[var(--x)]"
                />
                <div
                  data-card
                  style={style}
                  className={`absolute right-0 left-12 -translate-y-1/2 ${
                    toLeft
                      ? "md:right-[calc(100%_-_var(--x)_+_2rem)] md:left-auto md:w-[min(26rem,44%)] md:text-right"
                      : "md:right-auto md:left-[calc(var(--x)_+_2rem)] md:w-[min(26rem,44%)]"
                  }`}
                >
                  <p className="text-[0.7rem] tracking-[0.28em] text-[color:var(--bronze)] uppercase">{stop.slot}</p>
                  <h3 className={`${DISPLAY} mt-2 text-3xl leading-tight font-medium lg:text-4xl`}>{stop.title}</h3>
                  <p className={`mt-1 text-sm ${tone.muted}`}>
                    {stop.destination}, {EXPERIENCE_LABEL[stop.category]}
                  </p>
                  <p className={`mt-3 text-sm leading-relaxed ${tone.muted}`}>{stop.summary}</p>
                  {stop.stay ? (
                    <Link
                      href={`/stays/${stop.stay.slug}`}
                      className="mt-3 inline-block text-sm underline underline-offset-4 hover:opacity-70"
                    >
                      Add it to a stay at {stop.stay.name}
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
