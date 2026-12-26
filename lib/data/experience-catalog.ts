import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getActiveExperiences, type ExperienceCard } from "@/lib/data/experiences";

/**
 * The public /experiences catalogue: every active experience plus the active stays it can be
 * added to. Builds on the Day 2 getActiveExperiences() read; two extra lean queries.
 */

export type CatalogExperience = ExperienceCard & {
  stays: { slug: string; name: string }[];
};

export const getExperienceCatalog = cache(async (): Promise<CatalogExperience[]> => {
  const experiences = await getActiveExperiences();
  if (experiences.length === 0) return [];

  const links = await prisma.propertyExperience.findMany({
    where: { experienceId: { in: experiences.map((e) => e.id) } },
    select: { experienceId: true, propertyId: true },
  });
  const properties = links.length
    ? await prisma.property.findMany({
        where: { id: { in: Array.from(new Set(links.map((l) => l.propertyId))) }, isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, slug: true, name: true },
      })
    : [];
  const propertyById = new Map(properties.map((p) => [p.id, p]));

  return experiences.map((experience) => ({
    ...experience,
    stays: links
      .filter((l) => l.experienceId === experience.id)
      .flatMap((l) => {
        const property = propertyById.get(l.propertyId);
        return property ? [{ slug: property.slug, name: property.name }] : [];
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
  }));
});
