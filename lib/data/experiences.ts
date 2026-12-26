import { cache } from "react";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Lean reads only: we select exactly the columns the UI renders and never use
 * `include`, so Supabase egress stays small and nothing depends on relation
 * field names. Links are resolved through the foreign-key columns instead.
 */
export const experienceCardSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  category: true,
  destination: true,
  durationMinutes: true,
  pricePerGuestCents: true,
  maxGuests: true,
  image: true,
} satisfies Prisma.ExperienceSelect;

export type ExperienceCard = Prisma.ExperienceGetPayload<{
  select: typeof experienceCardSelect;
}>;

export const getFeaturedExperiences = cache(async (limit = 4): Promise<ExperienceCard[]> => {
  return prisma.experience.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: experienceCardSelect,
  });
});

export const getActiveExperiences = cache(async (): Promise<ExperienceCard[]> => {
  return prisma.experience.findMany({
    where: { isActive: true },
    orderBy: [{ destination: "asc" }, { title: "asc" }],
    select: experienceCardSelect,
  });
});

/** Experiences that can be attached to a given property (via PropertyExperience). */
export async function getExperiencesForProperty(propertyId: string): Promise<ExperienceCard[]> {
  const links = await prisma.propertyExperience.findMany({
    where: { propertyId },
    select: { experienceId: true },
  });
  if (links.length === 0) return [];

  return prisma.experience.findMany({
    where: { id: { in: links.map((l) => l.experienceId) }, isActive: true },
    orderBy: { title: "asc" },
    select: experienceCardSelect,
  });
}
