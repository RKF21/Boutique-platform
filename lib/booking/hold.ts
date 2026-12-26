import { BookingStatus, type Prisma } from "@/generated/prisma/client";
import { HOLD_MINUTES, MAX_ACTIVE_HOLDS_PER_USER } from "@/lib/booking/hold-constants";

/**
 * Hold policy. A PENDING reservation is a timed hold on the dates, not a promise:
 *  - it lasts HOLD_MINUTES from creation (stored in Booking.holdExpiresAt),
 *  - the booking_pending_has_hold CHECK guarantees every PENDING row has an expiry,
 *  - reads treat an expired hold as free the instant it expires (blockingBookingWhere),
 *  - the row itself is flipped to CANCELLED lazily by expireStaleHolds(), because the
 *    booking_no_overlap exclusion constraint cannot reference now() and would otherwise
 *    keep blocking the dates until something swept it.
 */
export { HOLD_MINUTES, MAX_ACTIVE_HOLDS_PER_USER };

export const HOLD_EXPIRED_REASON = "Hold expired";

/** Statuses that occupy the calendar. Must mirror the WHERE clause of booking_no_overlap. */
export const INVENTORY_STATUSES = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
] as const;

export function holdDeadline(now: Date = new Date()): Date {
  return new Date(now.getTime() + HOLD_MINUTES * 60_000);
}

export function isHoldLive(booking: { status: BookingStatus; holdExpiresAt: Date | null }, now: Date = new Date()) {
  return (
    booking.status === BookingStatus.PENDING &&
    booking.holdExpiresAt !== null &&
    booking.holdExpiresAt.getTime() > now.getTime()
  );
}

/** Bookings that genuinely block dates right now: confirmed stays plus UNEXPIRED holds. */
export function blockingBookingWhere(now: Date = new Date()): Prisma.BookingWhereInput {
  return {
    OR: [
      { status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] } },
      { status: BookingStatus.PENDING, holdExpiresAt: { gt: now } },
    ],
  };
}

type BookingDb = Pick<Prisma.TransactionClient, "booking">;

/**
 * Cancels holds whose time is up. Safe to call at any time and from any number of
 * requests at once (it is a single compare-and-set UPDATE). Returns how many it released.
 */
export async function expireStaleHolds(
  db: BookingDb,
  options: { propertyId?: string; now?: Date } = {},
): Promise<number> {
  const now = options.now ?? new Date();
  const result = await db.booking.updateMany({
    where: {
      status: BookingStatus.PENDING,
      holdExpiresAt: { lte: now },
      ...(options.propertyId ? { propertyId: options.propertyId } : {}),
    },
    data: {
      status: BookingStatus.CANCELLED,
      cancelledAt: now,
      cancellationReason: HOLD_EXPIRED_REASON,
    },
  });
  return result.count;
}
