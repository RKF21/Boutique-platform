import { BookingStatus, type PrismaClient } from "@/generated/prisma/client";
import { isUniqueViolation } from "@/lib/db-errors";
import type { ReviewInput } from "@/lib/validation/review";

/** What the service needs; `title` may be omitted entirely. */
export type ReviewDraft = Omit<ReviewInput, "title"> & { title?: string };

/**
 * Guest-side rules for reviews and the wishlist. Like lib/booking/service.ts these take the
 * database client as an argument and know nothing about sessions or Next.js.
 */

export type GuestErrorCode =
  | "NOT_FOUND"
  | "NOT_ELIGIBLE"
  | "ALREADY_REVIEWED"
  | "PROPERTY_UNAVAILABLE"
  | "TRY_AGAIN";

export type GuestFailure = { ok: false; code: GuestErrorCode; message: string };

function fail(code: GuestErrorCode, message: string): GuestFailure {
  return { ok: false, code, message };
}

export type ReviewResult = { ok: true; propertySlug: string } | GuestFailure;

/**
 * A review is allowed only for the guest's OWN stay that has been COMPLETED, and only once
 * (Review.bookingId is UNIQUE, which is what makes "once" true even under a double click).
 * Deliberately NOT allowed while CHECKED_IN: a verified review describes the whole stay.
 */
export async function createReview(db: PrismaClient, userId: string, input: ReviewDraft): Promise<ReviewResult> {
  const booking = await db.booking.findFirst({
    where: { id: input.bookingId, userId },
    select: { id: true, status: true, propertyId: true },
  });
  if (!booking) return fail("NOT_FOUND", "We could not find that stay on your account.");

  if (booking.status !== BookingStatus.COMPLETED) {
    return fail("NOT_ELIGIBLE", "You can review a stay once it has been completed.");
  }

  const property = await db.property.findUnique({
    where: { id: booking.propertyId },
    select: { slug: true },
  });
  if (!property) return fail("PROPERTY_UNAVAILABLE", "This property is no longer available.");

  try {
    await db.review.create({
      data: {
        userId,
        propertyId: booking.propertyId,
        bookingId: booking.id,
        rating: input.rating,
        title: input.title ?? null,
        body: input.body,
      },
      select: { id: true },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return fail("ALREADY_REVIEWED", "You have already reviewed this stay.");
    }
    throw error;
  }

  return { ok: true, propertySlug: property.slug };
}

export type FavoriteResult = { ok: true; favorited: boolean } | GuestFailure;

/**
 * Toggles a wishlist entry. Removing needs no checks; adding requires an active property.
 * Both directions are idempotent under double clicks (composite primary key + skipDuplicates).
 */
export async function toggleFavoriteFor(db: PrismaClient, userId: string, propertyId: string): Promise<FavoriteResult> {
  const removed = await db.favorite.deleteMany({ where: { userId, propertyId } });
  if (removed.count > 0) return { ok: true, favorited: false };

  const property = await db.property.findUnique({
    where: { id: propertyId },
    select: { isActive: true },
  });
  if (!property || !property.isActive) {
    return fail("PROPERTY_UNAVAILABLE", "This stay is no longer available.");
  }

  await db.favorite.createMany({ data: [{ userId, propertyId }], skipDuplicates: true });
  return { ok: true, favorited: true };
}
