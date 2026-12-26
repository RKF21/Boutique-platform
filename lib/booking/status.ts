import type { BookingStatus } from "@/generated/prisma/client";
import { formatShortDate } from "@/lib/format";
import { addDaysIso, todayIso } from "@/lib/booking/dates";

/**
 * The ONLY legal reservation status moves. Every writer (guest actions today,
 * the admin console on Day 4) must check canTransition() before updating.
 *
 *   PENDING ──► CONFIRMED ──► CHECKED_IN ──► COMPLETED
 *      │            │
 *      └────────────┴──────► CANCELLED
 *
 * COMPLETED and CANCELLED are terminal. A cancelled or expired hold is never revived;
 * the guest simply books again, which re-checks availability from scratch.
 */
export const STATUS_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED"],
  CHECKED_IN: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export const STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked in",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export function allowedTransitions(from: BookingStatus): readonly BookingStatus[] {
  return STATUS_TRANSITIONS[from];
}

export function isTerminalStatus(status: BookingStatus): boolean {
  return STATUS_TRANSITIONS[status].length === 0;
}

export type CancellationPolicyInput = {
  status: BookingStatus;
  /** yyyy-mm-dd, or the Date Prisma returns for a @db.Date column. */
  checkIn: string | Date;
  freeCancellationDays: number;
};

export type CancellationPolicy = {
  canCancel: boolean;
  /** release = giving back an unconfirmed hold; free = confirmed stay inside the free window. */
  kind: "release" | "free" | "blocked";
  /** Last day (yyyy-mm-dd) a confirmed stay can be cancelled online, or null. */
  freeUntil: string | null;
  /** Human-readable explanation when canCancel is false. */
  reason: string | null;
};

/**
 * Guest-facing cancellation policy, enforced on the server (the UI only reads it).
 *  - PENDING holds can always be released.
 *  - CONFIRMED stays can be cancelled online until `freeCancellationDays` before arrival.
 *    After that the guest contacts the house team (the admin console can still cancel).
 *  - Anything else is final.
 */
export function getCancellationPolicy(
  booking: CancellationPolicyInput,
  now: Date = new Date(),
): CancellationPolicy {
  const checkInIso =
    typeof booking.checkIn === "string" ? booking.checkIn : booking.checkIn.toISOString().slice(0, 10);

  if (booking.status === "PENDING") {
    return { canCancel: true, kind: "release", freeUntil: null, reason: null };
  }

  if (booking.status !== "CONFIRMED") {
    return {
      canCancel: false,
      kind: "blocked",
      freeUntil: null,
      reason:
        booking.status === "CANCELLED"
          ? "This reservation is already cancelled."
          : "This stay has started or finished, so it can no longer be cancelled online.",
    };
  }

  const freeUntil = addDaysIso(checkInIso, -Math.max(0, booking.freeCancellationDays));
  if (todayIso(now) <= freeUntil) {
    return { canCancel: true, kind: "free", freeUntil, reason: null };
  }

  return {
    canCancel: false,
    kind: "blocked",
    freeUntil,
    reason: `Free cancellation ended on ${formatShortDate(freeUntil)}. Please contact the house team to change this stay.`,
  };
}
