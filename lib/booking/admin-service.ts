import { BookingStatus, type PrismaClient } from "@/generated/prisma/client";
import { HOLD_EXPIRED_REASON, expireStaleHolds } from "@/lib/booking/hold";
import type { ServiceFailure } from "@/lib/booking/service";
import { STATUS_LABEL, canTransition } from "@/lib/booking/status";

/**
 * Host-side reservation moves. Same philosophy as lib/booking/service.ts: no Next.js, no
 * session, no email; takes the database client as an argument so scripts/verify-day4.ts can
 * exercise it against a real database.
 *
 * Every move is ONE compare-and-set UPDATE that re-asserts the status it read (and, for a
 * PENDING hold, that the hold is still alive). If two hosts click at once, or a hold expires
 * mid-click, exactly one write lands and the other gets a friendly failure, never a stomp.
 */

export type TransitionSuccess = { ok: true; from: BookingStatus; to: BookingStatus };
export type TransitionResult = TransitionSuccess | ServiceFailure;

function fail(code: ServiceFailure["code"], message: string): ServiceFailure {
  return { ok: false, code, message };
}

export async function transitionReservation(
  db: PrismaClient,
  reference: string,
  to: BookingStatus,
  options: { reason?: string; now?: Date } = {},
): Promise<TransitionResult> {
  const now = options.now ?? new Date();

  // Release dead holds first so a lapsed PENDING row is CANCELLED before we judge it.
  await expireStaleHolds(db, { now });

  const booking = await db.booking.findUnique({
    where: { reference },
    select: { id: true, status: true, cancellationReason: true },
  });
  if (!booking) return fail("NOT_FOUND", "We could not find that reservation.");

  const from = booking.status;

  if (from === BookingStatus.CANCELLED && booking.cancellationReason === HOLD_EXPIRED_REASON && to === BookingStatus.CONFIRMED) {
    return fail("HOLD_EXPIRED", "The guest's hold expired, so these dates were released. Ask them to book again.");
  }

  if (!canTransition(from, to)) {
    return fail(
      "INVALID_STATE",
      from === to
        ? `This reservation is already ${STATUS_LABEL[from].toLowerCase()}.`
        : `A ${STATUS_LABEL[from].toLowerCase()} reservation cannot move to ${STATUS_LABEL[to].toLowerCase()}.`,
    );
  }

  const data =
    to === BookingStatus.CANCELLED
      ? {
          status: to,
          holdExpiresAt: null,
          cancelledAt: now,
          cancellationReason: options.reason ? options.reason : "Cancelled by the house team",
        }
      : to === BookingStatus.CONFIRMED
        ? { status: to, holdExpiresAt: null }
        : { status: to };

  const updated = await db.booking.updateMany({
    where: {
      id: booking.id,
      status: from,
      // A hold only converts while it is still alive; otherwise the dates may already be free.
      ...(from === BookingStatus.PENDING && to === BookingStatus.CONFIRMED
        ? { holdExpiresAt: { gt: now } }
        : {}),
    },
    data,
  });

  if (updated.count === 1) return { ok: true, from, to };

  // Lost a race. Work out why so the message is accurate.
  const current = await db.booking.findUnique({
    where: { id: booking.id },
    select: { status: true, cancellationReason: true },
  });
  if (current?.status === BookingStatus.CANCELLED && current.cancellationReason === HOLD_EXPIRED_REASON) {
    return fail("HOLD_EXPIRED", "The guest's hold expired, so these dates were released. Ask them to book again.");
  }
  return fail("INVALID_STATE", "This reservation changed while you were updating it. Refresh and try again.");
}
