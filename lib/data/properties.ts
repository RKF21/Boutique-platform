import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { BookingStatus, type Prisma } from "@/generated/prisma/client";
import type { StaysQueryFilters } from "@/lib/validation/search";
import { getExperiencesForProperty } from "@/lib/data/experiences";
import { blockingBookingWhere } from "@/lib/booking/hold";

/**
 * Reads only. All queries use scalar foreign-key columns (propertyId, userId,
 * experienceId) rather than relation fields, so they are lean, they cannot
 * over-fetch, and they do not depend on how relations are named in the schema.
 */

/** Statuses that hold inventory. Must mirror the booking_no_overlap DB constraint. */
export const ACTIVE_BOOKING_STATUSES = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
] as const;

export const stayCardSelect = {
  id: true,
  slug: true,
  name: true,
  tagline: true,
  category: true,
  destination: true,
  country: true,
  nightlyRateCents: true,
  maxGuests: true,
  bedrooms: true,
  heroImage: true,
  isFeatured: true,
} satisfies Prisma.PropertySelect;

type StayCardRow = Prisma.PropertyGetPayload<{ select: typeof stayCardSelect }>;

export type StayCard = StayCardRow & {
  ratingAvg: number | null;
  ratingCount: number;
};

async function attachRatings(rows: StayCardRow[]): Promise<StayCard[]> {
  if (rows.length === 0) return [];

  const groups = await prisma.review.groupBy({
    by: ["propertyId"],
    where: { propertyId: { in: rows.map((r) => r.id) } },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const byProperty = new Map(groups.map((g) => [g.propertyId, g]));

  return rows.map((row) => {
    const g = byProperty.get(row.id);
    return {
      ...row,
      ratingAvg: g?._avg.rating ?? null,
      ratingCount: g?._count._all ?? 0,
    };
  });
}

export const getFeaturedProperties = cache(async (limit = 6): Promise<StayCard[]> => {
  const rows = await prisma.property.findMany({
    where: { isActive: true, isFeatured: true },
    orderBy: [{ nightlyRateCents: "desc" }],
    take: limit,
    select: stayCardSelect,
  });
  return attachRatings(rows);
});

/**
 * Multi-criteria search. Category, sort and density are applied client-side
 * (instant, animated with Flip); everything here changes WHICH rows come back.
 */
export async function searchProperties(filters: StaysQueryFilters): Promise<StayCard[]> {
  const where: Prisma.PropertyWhereInput = { isActive: true };

  if (filters.destination) {
    where.destination = { equals: filters.destination, mode: "insensitive" };
  }
  if (filters.guests) {
    where.maxGuests = { gte: filters.guests };
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.nightlyRateCents = {
      ...(filters.minPrice !== undefined ? { gte: filters.minPrice * 100 } : {}),
      ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice * 100 } : {}),
    };
  }
  if (filters.amenities.length > 0) {
    where.amenities = { hasEvery: filters.amenities };
  }

  if (filters.from && filters.to) {
    // Half-open [checkIn, checkOut): a stay ending the morning another begins does not conflict.
    const from = new Date(`${filters.from}T00:00:00Z`);
    const to = new Date(`${filters.to}T00:00:00Z`);
    const busy = await prisma.booking.findMany({
      where: {
        // Confirmed stays plus LIVE holds; an expired hold no longer hides a stay.
        ...blockingBookingWhere(),
        checkIn: { lt: to },
        checkOut: { gt: from },
      },
      select: { propertyId: true },
      distinct: ["propertyId"],
    });
    if (busy.length > 0) {
      where.id = { notIn: busy.map((b) => b.propertyId) };
    }
  }

  const rows = await prisma.property.findMany({
    where,
    orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
    select: stayCardSelect,
  });
  return attachRatings(rows);
}

export type StayFilterOptions = {
  destinations: string[];
  amenities: string[];
  priceMinUsd: number;
  priceMaxUsd: number;
  capacityMax: number;
  totalStays: number;
};

export const getStayFilterOptions = cache(async (): Promise<StayFilterOptions> => {
  const rows = await prisma.property.findMany({
    where: { isActive: true },
    select: {
      destination: true,
      amenities: true,
      nightlyRateCents: true,
      maxGuests: true,
    },
  });

  if (rows.length === 0) {
    return {
      destinations: [],
      amenities: [],
      priceMinUsd: 0,
      priceMaxUsd: 1000,
      capacityMax: 8,
      totalStays: 0,
    };
  }

  const step = 50;
  const prices = rows.map((r) => r.nightlyRateCents / 100);

  return {
    destinations: Array.from(new Set(rows.map((r) => r.destination))).sort((a, b) =>
      a.localeCompare(b),
    ),
    amenities: Array.from(new Set(rows.flatMap((r) => r.amenities))).sort((a, b) =>
      a.localeCompare(b),
    ),
    priceMinUsd: Math.floor(Math.min(...prices) / step) * step,
    priceMaxUsd: Math.ceil(Math.max(...prices) / step) * step,
    capacityMax: Math.min(20, Math.max(...rows.map((r) => r.maxGuests))),
    totalStays: rows.length,
  };
});

export type StayReview = {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  createdAt: Date;
  authorName: string;
};

export type RatingSummary = {
  avg: number | null;
  count: number;
  /** index 0 = 1 star ... index 4 = 5 stars */
  distribution: [number, number, number, number, number];
};

export const getStayBySlug = cache(async (slug: string) => {
  const property = await prisma.property.findUnique({ where: { slug } });
  if (!property || !property.isActive) return null;

  const [distributionRows, reviewRows, experiences] = await Promise.all([
    prisma.review.groupBy({
      by: ["rating"],
      where: { propertyId: property.id },
      _count: { _all: true },
    }),
    prisma.review.findMany({
      where: { propertyId: property.id },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: { id: true, rating: true, title: true, body: true, createdAt: true, userId: true },
    }),
    getExperiencesForProperty(property.id),
  ]);

  const authors = reviewRows.length
    ? await prisma.user.findMany({
        where: { id: { in: Array.from(new Set(reviewRows.map((r) => r.userId))) } },
        select: { id: true, name: true },
      })
    : [];
  const authorName = new Map(authors.map((a) => [a.id, a.name]));

  const distribution: RatingSummary["distribution"] = [0, 0, 0, 0, 0];
  let total = 0;
  let weighted = 0;
  for (const row of distributionRows) {
    const idx = row.rating - 1;
    if (idx >= 0 && idx <= 4) {
      distribution[idx] = row._count._all;
      total += row._count._all;
      weighted += row.rating * row._count._all;
    }
  }

  const rating: RatingSummary = {
    avg: total > 0 ? weighted / total : null,
    count: total,
    distribution,
  };

  const reviews: StayReview[] = reviewRows.map((r) => ({
    id: r.id,
    rating: r.rating,
    title: r.title,
    body: r.body,
    createdAt: r.createdAt,
    authorName: authorName.get(r.userId) ?? "Guest",
  }));

  return { property, rating, reviews, experiences };
});

export type StayDetail = NonNullable<Awaited<ReturnType<typeof getStayBySlug>>>;
