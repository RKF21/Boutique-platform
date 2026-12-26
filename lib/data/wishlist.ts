import { prisma } from "@/lib/prisma";
import { stayCardSelect } from "@/lib/data/properties";
import type { Prisma } from "@/generated/prisma/client";

/** Lean wishlist reads. Scalar lookups only, no `include`. */

export async function getFavoriteIds(userId: string): Promise<string[]> {
  const rows = await prisma.favorite.findMany({ where: { userId }, select: { propertyId: true } });
  return rows.map((r) => r.propertyId);
}

export async function isFavorite(userId: string, propertyId: string): Promise<boolean> {
  const row = await prisma.favorite.findUnique({
    where: { userId_propertyId: { userId, propertyId } },
    select: { propertyId: true },
  });
  return row !== null;
}

export type WishlistStay = Prisma.PropertyGetPayload<{ select: typeof stayCardSelect }>;

/** Saved stays, newest save first. Stays an operator has since hidden are left out. */
export async function getWishlist(userId: string): Promise<WishlistStay[]> {
  const favorites = await prisma.favorite.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { propertyId: true },
  });
  if (favorites.length === 0) return [];

  const properties = await prisma.property.findMany({
    where: { id: { in: favorites.map((f) => f.propertyId) }, isActive: true },
    select: stayCardSelect,
  });
  const byId = new Map(properties.map((p) => [p.id, p]));
  return favorites.flatMap((f) => {
    const property = byId.get(f.propertyId);
    return property ? [property] : [];
  });
}
