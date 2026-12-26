"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import "@/lib/gsap";
import type { StayCard, StayFilterOptions } from "@/lib/data/properties";
import { DISPLAY, tone } from "@/lib/design";
import { Filters } from "@/components/stays/filters";
import { PropertyCard } from "@/components/stays/property-card";
import { TabPill, type Tab } from "@/components/stays/tab-pill";
import {
  activeFilterCount,
  CATEGORY_PARAM_TO_ENUM,
  clearedQueryFilters,
  nightsBetween,
  parseStaysSearch,
  queryFiltersChanged,
  serializeFilters,
  SORT_VALUES,
  type CategoryParam,
  type Density,
  type SortValue,
  type StaysFilters,
} from "@/lib/validation/search";

// Flip is the only plugin this file needs that Day 1 may not have registered.
gsap.registerPlugin(Flip);

type Props = {
  stays: StayCard[];
  options: StayFilterOptions;
  initialFilters: StaysFilters;
  /** Ids of stays the signed-in guest has saved. Empty when signed out. */
  favoriteIds?: string[];
  signedIn?: boolean;
};

const SORT_LABEL: Record<SortValue, string> = {
  featured: "Featured",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
  rating: "Guest rating",
};

function sortStays(stays: StayCard[], sort: SortValue): StayCard[] {
  const list = [...stays];
  switch (sort) {
    case "price-asc":
      return list.sort((a, b) => a.nightlyRateCents - b.nightlyRateCents);
    case "price-desc":
      return list.sort((a, b) => b.nightlyRateCents - a.nightlyRateCents);
    case "rating":
      return list.sort(
        (a, b) => (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0) || b.ratingCount - a.ratingCount,
      );
    default:
      return list; // server order: featured first, then name
  }
}

export function StaysExplorer({ stays, options, initialFilters, favoriteIds = [], signedIn = false }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [filters, setFilters] = useState<StaysFilters>(initialFilters);
  // Always the latest filters for event handlers and timers. Both places that call setFilters
  // (commit and the URL-sync effect) update this ref first, so it never needs a render-time write.
  const filtersRef = useRef(filters);

  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);
  const hasMounted = useRef(false);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Canonical query strings that WE wrote to the URL (so the sync effect ignores echoes).
  const written = useRef<Set<string>>(new Set([serializeFilters(initialFilters)]));

  // ---------- URL <-> state ----------
  const writeUrl = (next: StaysFilters, mode: "history" | "router") => {
    const qs = serializeFilters(next);
    written.current.add(qs);
    const href = qs ? `${pathname}?${qs}` : pathname;
    if (mode === "history") {
      window.history.replaceState(null, "", href);
    } else {
      startTransition(() => router.replace(href, { scroll: false }));
    }
  };

  const commit = (patch: Partial<StaysFilters>) => {
    const prev = filtersRef.current;
    const next = { ...prev, ...patch };
    const layoutChanged =
      prev.category !== next.category || prev.density !== next.density || prev.sort !== next.sort;

    if (layoutChanged && gridRef.current) {
      flipState.current = Flip.getState(gridRef.current.querySelectorAll("[data-flip-id]"));
    }

    filtersRef.current = next;
    setFilters(next);

    if (queryFiltersChanged(prev, next)) {
      if (pushTimer.current) clearTimeout(pushTimer.current);
      pushTimer.current = setTimeout(() => writeUrl(filtersRef.current, "router"), 250);
    } else {
      writeUrl(next, "history");
    }
  };

  useEffect(
    () => () => {
      if (pushTimer.current) clearTimeout(pushTimer.current);
    },
    [],
  );

  // External URL changes (header link, back/forward, shared link opened in-app).
  const urlKey = searchParams.toString();
  useEffect(() => {
    const parsed = parseStaysSearch(Object.fromEntries(new URLSearchParams(urlKey).entries()));
    const canonical = serializeFilters(parsed);
    if (canonical === serializeFilters(filtersRef.current) || written.current.has(canonical)) return;
    written.current.add(canonical);
    filtersRef.current = parsed;
    setFilters(parsed);
  }, [urlKey]);

  // ---------- derived data ----------
  const sorted = useMemo(() => sortStays(stays, filters.sort), [stays, filters.sort]);
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const counts = useMemo(() => {
    const c = { all: sorted.length, hotels: 0, villas: 0, resorts: 0 };
    for (const s of sorted) {
      if (s.category === CATEGORY_PARAM_TO_ENUM.hotels) c.hotels++;
      else if (s.category === CATEGORY_PARAM_TO_ENUM.villas) c.villas++;
      else c.resorts++;
    }
    return c;
  }, [sorted]);

  const matches = (s: StayCard) =>
    filters.category === "all" || s.category === CATEGORY_PARAM_TO_ENUM[filters.category];

  const visibleCount = filters.category === "all" ? counts.all : counts[filters.category];
  const staysKey = stays.map((s) => s.id).join(",");

  const tabs: Tab[] = [
    { value: "all", label: "All stays", short: "All", count: counts.all },
    { value: "hotels", label: "Boutique hotels", short: "Hotels", count: counts.hotels },
    { value: "villas", label: "Private villas", short: "Villas", count: counts.villas },
    { value: "resorts", label: "Resorts", count: counts.resorts },
  ];

  const nights = filters.from && filters.to ? nightsBetween(filters.from, filters.to) : undefined;

  const detailQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (filters.from && filters.to) {
      p.set("from", filters.from);
      p.set("to", filters.to);
    }
    if (filters.guests) p.set("guests", String(filters.guests));
    const qs = p.toString();
    return qs ? `?${qs}` : "";
  }, [filters.from, filters.to, filters.guests]);

  // ---------- motion ----------
  useGSAP(
    () => {
      const grid = gridRef.current;
      if (!grid) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const state = flipState.current;
      flipState.current = null;

      if (reduced) {
        hasMounted.current = true;
        return;
      }

      if (state) {
        Flip.from(state, {
          duration: 0.8,
          ease: "power3.inOut",
          absolute: true,
          nested: true,
          stagger: 0.035,
          onEnter: (els) =>
            gsap.fromTo(
              els,
              { opacity: 0, scale: 0.94 },
              { opacity: 1, scale: 1, duration: 0.6, delay: 0.25, ease: "power2.out" },
            ),
          onLeave: (els) =>
            gsap.to(els, { opacity: 0, scale: 0.94, duration: 0.4, ease: "power2.in" }),
          onComplete: () => {
            gsap.set(grid.querySelectorAll("[data-flip-id]"), { clearProps: "opacity,transform" });
            ScrollTrigger.refresh();
          },
        });
        return;
      }

      // First paint, or new rows from the server after a filter change.
      const visible = gsap.utils
        .toArray<HTMLElement>("[data-flip-id]", grid)
        .filter((el) => !el.classList.contains("hidden"));
      gsap.fromTo(
        visible,
        { clipPath: "inset(0% 0% 100% 0%)" },
        {
          clipPath: "inset(0% 0% 0% 0%)",
          duration: hasMounted.current ? 0.7 : 1.1,
          ease: "expo.out",
          stagger: 0.06,
          clearProps: "clipPath",
        },
      );
      hasMounted.current = true;
    },
    {
      scope: rootRef,
      dependencies: [filters.category, filters.density, filters.sort, staysKey],
      revertOnUpdate: false,
    },
  );

  // ---------- render ----------
  const compact = filters.density === "compact";
  const activeCount = activeFilterCount(filters);
  const hasAny = stays.length > 0;

  return (
    <div ref={rootRef}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <TabPill
          tabs={tabs}
          value={filters.category}
          onChange={(value) => commit({ category: value as CategoryParam })}
          label="Stay type"
        />

        <div className="flex items-center gap-5">
          <div>
            <label htmlFor="sort" className="sr-only">
              Sort stays
            </label>
            <select
              id="sort"
              value={filters.sort}
              onChange={(e) => commit({ sort: e.target.value as SortValue })}
              className={`h-10 border-b ${tone.lineStrong} bg-transparent pr-2 text-sm focus-visible:outline-none`}
            >
              {SORT_VALUES.map((v) => (
                <option key={v} value={v}>
                  {SORT_LABEL[v]}
                </option>
              ))}
            </select>
          </div>

          <div role="group" aria-label="Layout density" className="flex gap-1">
            {(["comfortable", "compact"] as Density[]).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={filters.density === d}
                aria-label={d === "comfortable" ? "Large cards" : "Compact grid"}
                onClick={() => commit({ density: d })}
                className={`flex size-10 items-center justify-center rounded-full border transition-colors ${tone.line} ${
                  filters.density === d ? "bg-[color:var(--ink)] text-[color:var(--surface)]" : ""
                }`}
              >
                <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden="true">
                  {d === "comfortable" ? (
                    <>
                      <rect x="2" y="2" width="7" height="16" rx="1" />
                      <rect x="11" y="2" width="7" height="16" rx="1" />
                    </>
                  ) : (
                    <>
                      <rect x="2" y="2" width="4" height="7" rx="0.5" />
                      <rect x="8" y="2" width="4" height="7" rx="0.5" />
                      <rect x="14" y="2" width="4" height="7" rx="0.5" />
                      <rect x="2" y="11" width="4" height="7" rx="0.5" />
                      <rect x="8" y="11" width="4" height="7" rx="0.5" />
                      <rect x="14" y="11" width="4" height="7" rx="0.5" />
                    </>
                  )}
                </svg>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-10">
        <Filters
          filters={filters}
          options={options}
          activeCount={activeCount}
          onChange={commit}
          onReset={() => commit(clearedQueryFilters(filtersRef.current))}
        />
      </div>

      <p className={`mt-10 text-sm ${tone.muted}`} aria-live="polite">
        {visibleCount} {visibleCount === 1 ? "stay" : "stays"}
        {nights ? ` available for ${nights} ${nights === 1 ? "night" : "nights"}` : ""}
      </p>

      <div
        ref={gridRef}
        className={`mt-6 grid transition-opacity duration-300 ${
          compact
            ? "grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4"
            : "grid-cols-1 gap-x-10 gap-y-16 md:grid-cols-2"
        } ${isPending ? "opacity-50" : "opacity-100"}`}
      >
        {sorted.map((stay, index) => (
          <PropertyCard
            key={stay.id}
            stay={stay}
            href={`/stays/${stay.slug}${detailQuery}`}
            compact={compact}
            hidden={!matches(stay)}
            nights={nights}
            preload={index < 2}
            favorited={favoriteSet.has(stay.id)}
            signedIn={signedIn}
          />
        ))}
      </div>

      {visibleCount === 0 && (
        <div className="mx-auto mt-16 max-w-md text-center">
          <p className={`${DISPLAY} text-3xl`}>
            {hasAny ? "Nothing of that kind fits these filters." : "Nothing fits these filters."}
          </p>
          <p className={`mt-3 ${tone.muted}`}>
            {hasAny
              ? "Try another stay type, or widen your dates and price."
              : "Try fewer amenities, a wider price range or different dates."}
          </p>
          <div className="mt-6 flex justify-center gap-6 text-sm">
            {hasAny && filters.category !== "all" && (
              <button
                type="button"
                className="underline underline-offset-4"
                onClick={() => commit({ category: "all" })}
              >
                Show all stay types
              </button>
            )}
            {activeCount > 0 && (
              <button
                type="button"
                className="underline underline-offset-4"
                onClick={() => commit(clearedQueryFilters(filtersRef.current))}
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
