/**
 * Calendar-date helpers shared by the booking widget (client) and the booking
 * service (server). Dates are timezone-free "yyyy-mm-dd" strings; arithmetic is
 * always done in UTC so a stay is the same stay in Dhaka, Lisbon and Honolulu.
 * A stay is the half-open interval [checkIn, checkOut): the checkout morning
 * does not occupy the night, so back-to-back stays never conflict.
 */
export { nightsBetween, todayIso } from "@/lib/validation/search";

export const MAX_NIGHTS = 30;

export type DateRangeIso = { from: string; to: string };

export function isoToUtcDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function addDaysIso(iso: string, days: number): string {
  const d = isoToUtcDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Every occupied night in [from, to), as yyyy-mm-dd. Capped so bad input can never spin. */
export function nightsInRange(from: string, to: string): string[] {
  const out: string[] = [];
  let cursor = from;
  while (cursor < to && out.length < 400) {
    out.push(cursor);
    cursor = addDaysIso(cursor, 1);
  }
  return out;
}

/** Union of all occupied nights across many ranges, for O(1) lookups in the calendar. */
export function blockedNightSet(ranges: readonly DateRangeIso[]): Set<string> {
  const set = new Set<string>();
  for (const range of ranges) {
    for (const night of nightsInRange(range.from, range.to)) set.add(night);
  }
  return set;
}

export function rangeHasBlockedNight(from: string, to: string, blocked: ReadonlySet<string>): boolean {
  return nightsInRange(from, to).some((night) => blocked.has(night));
}

/** Local-calendar Date -> yyyy-mm-dd (what react-day-picker hands us). */
export function localDateToIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** yyyy-mm-dd -> local-calendar Date at midnight (what react-day-picker expects). */
export function isoToLocalDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

/** "2026-12-12" -> "Sat, Dec 12, 2026" (calendar dates are timezone-free, so format in UTC). */
export function formatLongDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(isoToUtcDate(iso));
}
