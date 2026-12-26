import type { PrismaClient } from "@/generated/prisma/client";
import { isForeignKeyViolation, isRecordNotFound, isUniqueViolation } from "@/lib/db-errors";
import { slugify } from "@/lib/slug";
import type { ExperienceInput, PropertyInput } from "@/lib/validation/admin";

/**
 * Stay and experience writes for the operator console. Like the other services this takes the
 * database client as an argument and knows nothing about sessions, Next.js or caching, so
 * scripts/verify-day4.ts can run it against a real database.
 *
 * Both directions of the stay <-> experience link are written in the SAME statement as the row
 * itself (a nested write), so a stay can never be saved with half of its experiences linked.
 */

export type CatalogFailure = {
  ok: false;
  code: "INVALID_INPUT" | "NOT_FOUND";
  message: string;
  fieldErrors?: Record<string, string>;
};
export type CatalogSaved = { ok: true; id: string; slug: string; created: boolean };
export type CatalogResult = CatalogSaved | CatalogFailure;

const MAX_SLUG_ATTEMPTS = 6;

export async function upsertProperty(db: PrismaClient, input: PropertyInput): Promise<CatalogResult> {
  const { id, experienceIds, nightlyRateUsd, architect, yearBuilt, ...rest } = input;

  if (experienceIds.length > 0) {
    const found = await db.experience.count({ where: { id: { in: experienceIds } } });
    if (found !== experienceIds.length) {
      return {
        ok: false,
        code: "INVALID_INPUT",
        message: "One of the selected experiences no longer exists. Refresh and try again.",
        fieldErrors: { experienceIds: "One of these experiences no longer exists" },
      };
    }
  }

  const fields = {
    ...rest,
    nightlyRateCents: nightlyRateUsd * 100,
    architect: architect ?? null,
    yearBuilt: yearBuilt ?? null,
  };
  const links = experienceIds.map((experienceId) => ({ experienceId }));

  try {
    if (id) {
      const updated = await db.property.update({
        where: { id },
        // The slug is never part of `fields`, so an edit can never break a shared link.
        data: { ...fields, experiences: { deleteMany: {}, create: links } },
        select: { id: true, slug: true },
      });
      return { ok: true, id: updated.id, slug: updated.slug, created: false };
    }

    const base = slugify(rest.name) || "stay";
    for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt += 1) {
      const slug = attempt === 1 ? base : `${base}-${attempt}`;
      if (await db.property.findUnique({ where: { slug }, select: { id: true } })) continue;
      try {
        const created = await db.property.create({
          data: { ...fields, slug, experiences: { create: links } },
          select: { id: true, slug: true },
        });
        return { ok: true, id: created.id, slug: created.slug, created: true };
      } catch (error) {
        if (isUniqueViolation(error)) continue; // someone took the slug between the check and the insert
        throw error;
      }
    }
    return {
      ok: false,
      code: "INVALID_INPUT",
      message: "A stay with a very similar name already exists. Make the name more distinct.",
      fieldErrors: { name: "Choose a more distinct name" },
    };
  } catch (error) {
    if (isRecordNotFound(error)) return { ok: false, code: "NOT_FOUND", message: "That stay no longer exists." };
    if (isForeignKeyViolation(error)) {
      return { ok: false, code: "INVALID_INPUT", message: "A linked experience no longer exists. Refresh and try again." };
    }
    throw error;
  }
}

export async function upsertExperience(db: PrismaClient, input: ExperienceInput): Promise<CatalogResult> {
  const { id, propertyIds, pricePerGuestUsd, ...rest } = input;

  if (propertyIds.length > 0) {
    const found = await db.property.count({ where: { id: { in: propertyIds } } });
    if (found !== propertyIds.length) {
      return {
        ok: false,
        code: "INVALID_INPUT",
        message: "One of the selected stays no longer exists. Refresh and try again.",
        fieldErrors: { propertyIds: "One of these stays no longer exists" },
      };
    }
  }

  const fields = { ...rest, pricePerGuestCents: pricePerGuestUsd * 100 };
  const links = propertyIds.map((propertyId) => ({ propertyId }));

  try {
    if (id) {
      const updated = await db.experience.update({
        where: { id },
        data: { ...fields, properties: { deleteMany: {}, create: links } },
        select: { id: true, slug: true },
      });
      return { ok: true, id: updated.id, slug: updated.slug, created: false };
    }

    const base = slugify(rest.title) || "experience";
    for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt += 1) {
      const slug = attempt === 1 ? base : `${base}-${attempt}`;
      if (await db.experience.findUnique({ where: { slug }, select: { id: true } })) continue;
      try {
        const created = await db.experience.create({
          data: { ...fields, slug, properties: { create: links } },
          select: { id: true, slug: true },
        });
        return { ok: true, id: created.id, slug: created.slug, created: true };
      } catch (error) {
        if (isUniqueViolation(error)) continue;
        throw error;
      }
    }
    return {
      ok: false,
      code: "INVALID_INPUT",
      message: "An experience with a very similar title already exists. Make the title more distinct.",
      fieldErrors: { title: "Choose a more distinct title" },
    };
  } catch (error) {
    if (isRecordNotFound(error)) return { ok: false, code: "NOT_FOUND", message: "That experience no longer exists." };
    if (isForeignKeyViolation(error)) {
      return { ok: false, code: "INVALID_INPUT", message: "A linked stay no longer exists. Refresh and try again." };
    }
    throw error;
  }
}
