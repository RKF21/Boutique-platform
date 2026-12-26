import type { ExperienceCategory, PropertyCategory } from "@/generated/prisma/client";

export const CATEGORY_LABEL: Record<PropertyCategory, string> = {
  BOUTIQUE_HOTEL: "Boutique hotel",
  PRIVATE_VILLA: "Private villa",
  RESORT: "Resort",
};

export const EXPERIENCE_LABEL: Record<ExperienceCategory, string> = {
  CULINARY: "Culinary",
  ARCHITECTURE: "Architecture",
  MARITIME: "Maritime",
  WELLNESS: "Wellness",
  CULTURE: "Culture",
};

const usd0 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const usd2 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(cents: number): string {
  return usd0.format(cents / 100);
}

export function formatMoneyExact(cents: number): string {
  return usd2.format(cents / 100);
}

export function formatDollars(dollars: number): string {
  return usd0.format(dollars);
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

/** "Elena Marchetti" -> "Elena M." (reviewer privacy). */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? "Guest";
  return `${parts[0]} ${parts[parts.length - 1]![0]!.toUpperCase()}.`;
}

export function formatMonthYear(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** ISO yyyy-mm-dd -> "Dec 12" (calendar dates are timezone-free, so format in UTC). */
export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

export function formatRating(avg: number | null): string {
  return avg === null ? "New" : (Math.round(avg * 10) / 10).toFixed(1);
}
