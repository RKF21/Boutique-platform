import type { ExperienceCategory } from "@/generated/prisma/client";

/**
 * Builds "a day, composed": one real experience per part of the day, drawn from the live
 * catalogue. Pure and deterministic so the page and the DrawSVG path always agree.
 */

export type DayStop = {
  slot: string;
  title: string;
  destination: string;
  category: ExperienceCategory;
  summary: string;
  /** First stay this experience can be added to, if any. */
  stay: { slug: string; name: string } | null;
};

type Source = {
  id: string;
  title: string;
  summary: string;
  destination: string;
  category: ExperienceCategory;
  stays: { slug: string; name: string }[];
};

const SLOTS: { slot: string; categories: readonly ExperienceCategory[] }[] = [
  { slot: "First light", categories: ["WELLNESS", "CULTURE"] },
  { slot: "Midday", categories: ["ARCHITECTURE"] },
  { slot: "Golden hour", categories: ["MARITIME"] },
  { slot: "After dark", categories: ["CULINARY"] },
];

export function buildDay(experiences: readonly Source[]): DayStop[] {
  const used = new Set<string>();
  const destinations = new Set<string>();
  const stops: DayStop[] = [];

  for (const { slot, categories } of SLOTS) {
    const candidates = experiences.filter((e) => categories.includes(e.category) && !used.has(e.id));
    // Prefer a new destination so the day travels instead of repeating one place.
    const pick = candidates.find((e) => !destinations.has(e.destination)) ?? candidates[0];
    if (!pick) continue;

    used.add(pick.id);
    destinations.add(pick.destination);
    stops.push({
      slot,
      title: pick.title,
      destination: pick.destination,
      category: pick.category,
      summary: pick.summary,
      stay: pick.stays[0] ?? null,
    });
  }
  return stops;
}
