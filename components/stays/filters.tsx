"use client";

import { useEffect, useRef, useState } from "react";
import type { DateRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import type { StayFilterOptions } from "@/lib/data/properties";
import { formatDollars, formatShortDate } from "@/lib/format";
import { tone } from "@/lib/design";
import type { StaysFilters } from "@/lib/validation/search";

type Props = {
  filters: StaysFilters;
  options: StayFilterOptions;
  activeCount: number;
  onChange: (patch: Partial<StaysFilters>) => void;
  onReset: () => void;
};

const triggerClass = `flex h-11 w-full items-center justify-between gap-3 border-b ${tone.lineStrong} bg-transparent px-0 text-left text-sm focus-visible:border-[color:var(--bronze)] focus-visible:outline-none`;

const labelClass = `mb-1 block text-xs font-medium ${tone.muted}`;

function toIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function fromIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function Filters({ filters, options, activeCount, onChange, onReset }: Props) {
  // ---- dates ----
  const [datesOpen, setDatesOpen] = useState(false);
  const committedRange: DateRange | undefined =
    filters.from && filters.to ? { from: fromIso(filters.from), to: fromIso(filters.to) } : undefined;
  // A half-finished pick (arrival chosen, departure not yet) lives in `draft`. It is tagged with the
  // committed dates it started from, so the moment the URL changes (reset, back button, shared link)
  // the stale draft is ignored and the committed dates show. Derived, so no effect is needed.
  const datesKey = `${filters.from ?? ""}|${filters.to ?? ""}`;
  const [draft, setDraft] = useState<{ key: string; range: DateRange | undefined }>({
    key: datesKey,
    range: committedRange,
  });
  const draftRange = draft.key === datesKey ? draft.range : committedRange;
  const setDraftRange = (range: DateRange | undefined) => setDraft({ key: datesKey, range });

  const handleRange = (range: DateRange | undefined) => {
    setDraftRange(range);
    if (!range?.from) {
      onChange({ from: undefined, to: undefined });
      return;
    }
    if (range.to && toIso(range.to) !== toIso(range.from)) {
      onChange({ from: toIso(range.from), to: toIso(range.to) });
      setDatesOpen(false);
    }
  };

  const dateLabel =
    filters.from && filters.to
      ? `${formatShortDate(filters.from)} to ${formatShortDate(filters.to)}`
      : "Add dates";

  // ---- guests ----
  const capacity = Math.max(1, options.capacityMax);
  const guests = filters.guests ?? 0;

  // ---- price (draft while dragging, committed after a short pause) ----
  const lo = options.priceMinUsd;
  const hi = options.priceMaxUsd;
  const committedPrice: [number, number] = [filters.minPrice ?? lo, filters.maxPrice ?? hi];
  const priceKey = `${committedPrice[0]}|${committedPrice[1]}|${lo}|${hi}`;
  const [priceState, setPriceState] = useState<{ key: string; value: [number, number] }>({
    key: priceKey,
    value: committedPrice,
  });
  const priceDraft = priceState.key === priceKey ? priceState.value : committedPrice;
  const priceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (priceTimer.current) clearTimeout(priceTimer.current);
    },
    [],
  );

  const handlePrice = (value: number | readonly number[]) => {
    const arr = Array.isArray(value) ? value : [value];
    const next: [number, number] = [arr[0] ?? lo, arr[1] ?? hi];
    setPriceState({ key: priceKey, value: next });
    if (priceTimer.current) clearTimeout(priceTimer.current);
    priceTimer.current = setTimeout(() => {
      onChange({
        minPrice: next[0] <= lo ? undefined : next[0],
        maxPrice: next[1] >= hi ? undefined : next[1],
      });
    }, 350);
  };

  const priceActive = filters.minPrice !== undefined || filters.maxPrice !== undefined;
  const priceLabel = priceActive
    ? `${formatDollars(filters.minPrice ?? lo)} to ${formatDollars(filters.maxPrice ?? hi)}`
    : "Any price";

  // ---- amenities ----
  const toggleAmenity = (amenity: string) => {
    const has = filters.amenities.includes(amenity);
    onChange({
      amenities: has
        ? filters.amenities.filter((a) => a !== amenity)
        : [...filters.amenities, amenity],
    });
  };

  return (
    <section aria-label="Filter stays" className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-5">
      <div>
        <label htmlFor="filter-destination" className={labelClass}>
          Destination
        </label>
        <select
          id="filter-destination"
          value={filters.destination ?? ""}
          onChange={(e) => onChange({ destination: e.target.value || undefined })}
          className={`${triggerClass} appearance-none`}
        >
          <option value="">All destinations</option>
          {options.destinations.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className={labelClass}>Dates</span>
        <Popover open={datesOpen} onOpenChange={setDatesOpen}>
          <PopoverTrigger className={triggerClass}>
            <span className={filters.from ? "" : tone.muted}>{dateLabel}</span>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-0">
            <Calendar
              mode="range"
              numberOfMonths={2}
              selected={draftRange}
              onSelect={handleRange}
              disabled={{ before: startOfToday() }}
              defaultMonth={draftRange?.from ?? startOfToday()}
            />
            {filters.from && filters.to && (
              <div className="border-t px-4 py-3">
                <button
                  type="button"
                  className="text-sm underline underline-offset-4"
                  onClick={() => {
                    setDraftRange(undefined);
                    onChange({ from: undefined, to: undefined });
                    setDatesOpen(false);
                  }}
                >
                  Clear dates
                </button>
              </div>
            )}
          </PopoverContent>
        </Popover>
      </div>

      <div>
        <span className={labelClass} id="guests-label">
          Guests
        </span>
        <div
          role="group"
          aria-labelledby="guests-label"
          className={`flex h-11 items-center justify-between border-b ${tone.lineStrong}`}
        >
          <button
            type="button"
            aria-label="Fewer guests"
            disabled={guests === 0}
            onClick={() => onChange({ guests: guests <= 1 ? undefined : guests - 1 })}
            className="flex size-10 items-center justify-center rounded-full border border-[color:color-mix(in_oklab,var(--ink)_24%,transparent)] text-lg leading-none disabled:opacity-30"
          >
            <span aria-hidden="true">−</span>
          </button>
          <span className="text-sm" aria-live="polite">
            {guests === 0 ? "Any number" : `${guests} ${guests === 1 ? "guest" : "guests"}`}
          </span>
          <button
            type="button"
            aria-label="More guests"
            disabled={guests >= capacity}
            onClick={() => onChange({ guests: Math.min(capacity, guests + 1) })}
            className="flex size-10 items-center justify-center rounded-full border border-[color:color-mix(in_oklab,var(--ink)_24%,transparent)] text-lg leading-none disabled:opacity-30"
          >
            <span aria-hidden="true">+</span>
          </button>
        </div>
      </div>

      <div>
        <span className={labelClass}>Nightly price</span>
        <Popover>
          <PopoverTrigger className={triggerClass}>
            <span className={priceActive ? "" : tone.muted}>{priceLabel}</span>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 p-5">
            <p className="mb-5 text-sm font-medium">
              {formatDollars(priceDraft[0])} to {formatDollars(priceDraft[1])}
              {priceDraft[1] >= hi ? "+" : ""}
            </p>
            <Slider
              min={lo}
              max={hi}
              step={50}
              value={priceDraft}
              onValueChange={handlePrice}
              aria-label="Nightly price range"
            />
          </PopoverContent>
        </Popover>
      </div>

      <div>
        <span className={labelClass}>Amenities</span>
        <Popover>
          <PopoverTrigger className={triggerClass}>
            <span className={filters.amenities.length ? "" : tone.muted}>
              {filters.amenities.length ? `${filters.amenities.length} selected` : "Any amenities"}
            </span>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 p-4">
            <div className="flex flex-wrap gap-2">
              {options.amenities.map((amenity) => {
                const on = filters.amenities.includes(amenity);
                return (
                  <button
                    key={amenity}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleAmenity(amenity)}
                    className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                      on
                        ? "border-transparent bg-primary text-primary-foreground"
                        : "border-border hover:bg-accent"
                    }`}
                  >
                    {amenity}
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {activeCount > 0 && (
        <div className="sm:col-span-2 lg:col-span-5">
          <button type="button" onClick={onReset} className="text-sm underline underline-offset-4">
            Reset {activeCount === 1 ? "filter" : `${activeCount} filters`}
          </button>
        </div>
      )}
    </section>
  );
}
