import { z } from "zod";
import type { PropertyCategory } from "@/generated/prisma/client";

/**
 * Isomorphic: imported by the /stays Server Component (to parse untrusted
 * URL params) AND by the client explorer (to build shareable URLs).
 * Every field uses .catch(undefined), so a garbage URL never throws; it just
 * degrades to "no filter".
 */

export const CATEGORY_PARAMS = ["all", "hotels", "villas", "resorts"] as const;
export type CategoryParam = (typeof CATEGORY_PARAMS)[number];

export const CATEGORY_PARAM_TO_ENUM: Record<Exclude<CategoryParam, "all">, PropertyCategory> = {
  hotels: "BOUTIQUE_HOTEL",
  villas: "PRIVATE_VILLA",
  resorts: "RESORT",
};

export const SORT_VALUES = ["featured", "price-asc", "price-desc", "rating"] as const;
export type SortValue = (typeof SORT_VALUES)[number];

export const DENSITIES = ["comfortable", "compact"] as const;
export type Density = (typeof DENSITIES)[number];

export const MAX_GUESTS_FILTER = 20;
export const MAX_PRICE_FILTER_USD = 100_000;

export type StaysFilters = {
  category: CategoryParam;
  destination?: string;
  guests?: number;
  minPrice?: number; // whole USD
  maxPrice?: number; // whole USD
  from?: string; // yyyy-mm-dd
  to?: string; // yyyy-mm-dd
  amenities: string[];
  sort: SortValue;
  density: Density;
};

/** The subset of filters that changes WHICH rows the database returns. */
export type StaysQueryFilters = Pick<
  StaysFilters,
  "destination" | "guests" | "minPrice" | "maxPrice" | "from" | "to" | "amenities"
>;

export type RawSearchParams = Record<string, string | string[] | undefined>;

const firstValue = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value);

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  });

const intInRange = (min: number, max: number) =>
  z
    .string()
    .regex(/^\d{1,6}$/)
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));

const param = <T extends z.ZodType>(schema: T) =>
  z.preprocess(firstValue, schema.optional()).catch(undefined);

const amenitiesParam = z
  .string()
  .transform((s) =>
    Array.from(
      new Set(
        s
          .split(",")
          .map((a) => a.trim())
          .filter((a) => a.length > 0 && a.length <= 40),
      ),
    ).slice(0, 12),
  );

const schema = z.object({
  category: param(z.enum(CATEGORY_PARAMS)),
  destination: param(z.string().trim().min(1).max(60)),
  guests: param(intInRange(1, MAX_GUESTS_FILTER)),
  min: param(intInRange(0, MAX_PRICE_FILTER_USD)),
  max: param(intInRange(0, MAX_PRICE_FILTER_USD)),
  from: param(isoDate),
  to: param(isoDate),
  amenities: param(amenitiesParam),
  sort: param(z.enum(SORT_VALUES)),
  density: param(z.enum(DENSITIES)),
});

export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function nightsBetween(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export function parseStaysSearch(raw: RawSearchParams): StaysFilters {
  const parsed = schema.parse(raw);

  let { from, to } = parsed;
  // Availability needs a valid, future, non-empty range. Anything else is dropped.
  if (!from || !to || nightsBetween(from, to) < 1 || from < todayIso()) {
    from = undefined;
    to = undefined;
  }

  let minPrice = parsed.min;
  let maxPrice = parsed.max;
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  return {
    category: parsed.category ?? "all",
    destination: parsed.destination,
    guests: parsed.guests,
    minPrice,
    maxPrice,
    from,
    to,
    amenities: parsed.amenities ?? [],
    sort: parsed.sort ?? "featured",
    density: parsed.density ?? "comfortable",
  };
}

/** Canonical, default-free query string. Equal filters always serialize identically. */
export function serializeFilters(filters: StaysFilters): string {
  const p = new URLSearchParams();
  if (filters.category !== "all") p.set("category", filters.category);
  if (filters.destination) p.set("destination", filters.destination);
  if (filters.guests) p.set("guests", String(filters.guests));
  if (filters.minPrice !== undefined) p.set("min", String(filters.minPrice));
  if (filters.maxPrice !== undefined) p.set("max", String(filters.maxPrice));
  if (filters.from && filters.to) {
    p.set("from", filters.from);
    p.set("to", filters.to);
  }
  if (filters.amenities.length > 0) p.set("amenities", [...filters.amenities].sort().join(","));
  if (filters.sort !== "featured") p.set("sort", filters.sort);
  if (filters.density !== "comfortable") p.set("density", filters.density);
  return p.toString();
}

/** True when at least one DATABASE-affecting filter changed between two states. */
export function queryFiltersChanged(a: StaysFilters, b: StaysFilters): boolean {
  const pick = (f: StaysFilters): string =>
    JSON.stringify([
      f.destination ?? null,
      f.guests ?? null,
      f.minPrice ?? null,
      f.maxPrice ?? null,
      f.from ?? null,
      f.to ?? null,
      [...f.amenities].sort(),
    ]);
  return pick(a) !== pick(b);
}

export function activeFilterCount(filters: StaysFilters): number {
  let n = 0;
  if (filters.destination) n++;
  if (filters.guests) n++;
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) n++;
  if (filters.from && filters.to) n++;
  n += filters.amenities.length;
  return n;
}

export function clearedQueryFilters(filters: StaysFilters): StaysFilters {
  return {
    ...filters,
    destination: undefined,
    guests: undefined,
    minPrice: undefined,
    maxPrice: undefined,
    from: undefined,
    to: undefined,
    amenities: [],
  };
}
