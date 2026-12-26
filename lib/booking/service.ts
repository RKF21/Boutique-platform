import { randomBytes } from "node:crypto";
import { BookingStatus, type PrismaClient } from "@/generated/prisma/client";
import { calculateQuote } from "@/lib/pricing";
import { isoToUtcDate, nightsBetween } from "@/lib/booking/dates";
import {
  HOLD_EXPIRED_REASON,
  INVENTORY_STATUSES,
  MAX_ACTIVE_HOLDS_PER_USER,
  expireStaleHolds,
  holdDeadline,
} from "@/lib/booking/hold";
import { canTransition, getCancellationPolicy } from "@/lib/booking/status";
import type { BookingInput } from "@/lib/validation/booking";

/**
 * The booking rules, with no Next.js, no session and no email in sight.
 * Server Actions (lib/actions/booking.ts) authenticate, validate and send mail;
 * everything that decides whether a reservation is VALID lives here, takes the
 * database client as an argument, and can therefore be exercised by
 * scripts/verify-booking.ts against a real database.
 *
 * Concurrency model: Postgres is the referee. The booking_no_overlap EXCLUDE
 * constraint makes it physically impossible to store two live reservations for
 * overlapping nights of one property, so two simultaneous requests can both
 * pass the friendly pre-check below and the database still lets exactly one
 * insert through. The loser gets a normal "dates taken" result, not an error.
 */

export type BookingErrorCode =
  | "PROPERTY_UNAVAILABLE"
  | "GUEST_LIMIT"
  | "INVALID_EXPERIENCE"
  | "DATES_TAKEN"
  | "TOO_MANY_HOLDS"
  | "HOLD_EXPIRED"
  | "NOT_FOUND"
  | "INVALID_STATE"
  | "CANCELLATION_NOT_ALLOWED"
  | "TRY_AGAIN";

export type ServiceFailure = { ok: false; code: BookingErrorCode; message: string };

function fail(code: BookingErrorCode, message: string): ServiceFailure {
  return { ok: false, code, message };
}

export type ReserveSuccess = {
  ok: true;
  booking: {
    id: string;
    reference: string;
    propertyId: string;
    holdExpiresAt: Date;
    totalCents: number;
  };
};
export type ReserveResult = ReserveSuccess | ServiceFailure;

export type ConfirmResult = { ok: true; alreadyConfirmed: boolean } | ServiceFailure;
export type CancelResult = { ok: true; wasConfirmed: boolean } | ServiceFailure;

// ───────────── error classification ─────────────

type PrismaLikeError = {
  code?: unknown;
  message?: unknown;
  meta?: { driverAdapterError?: { cause?: { code?: unknown; originalCode?: unknown } } };
};

function postgresCode(error: unknown): string | null {
  const e = error as PrismaLikeError | null;
  const cause = e?.meta?.driverAdapterError?.cause;
  const code = cause?.originalCode ?? cause?.code;
  return typeof code === "string" ? code : null;
}

/**
 * Prisma 7 + @prisma/adapter-pg reports Postgres 23P01 as PrismaClientKnownRequestError
 * with code P2039 and the real SQLSTATE under meta.driverAdapterError.cause (verified
 * against a live database; it is NOT P2002 or P2034). The message checks are a fallback
 * in case a future Prisma release reshuffles the metadata.
 */
export function isExclusionViolation(error: unknown): boolean {
  if (postgresCode(error) === "23P01") return true;
  const message = String((error as PrismaLikeError | null)?.message ?? "");
  return message.includes("23P01") || message.includes("booking_no_overlap");
}

function isUniqueViolation(error: unknown): boolean {
  const e = error as PrismaLikeError | null;
  return e?.code === "P2002" || postgresCode(error) === "23505";
}

// ───────────── references ─────────────

// No 0/O/1/I so a reference read over the phone is unambiguous.
const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateReference(): string {
  const bytes = randomBytes(6);
  let out = "SLN-";
  for (const byte of bytes) out += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
  return out;
}

// ───────────── reserve ─────────────

type TxOutcome =
  | { kind: "created"; booking: ReserveSuccess["booking"] }
  | { kind: "taken" }
  | { kind: "too_many_holds" };

/**
 * Creates a PENDING hold for the requested dates. The price is computed here from
 * database rows; nothing monetary is read from the client.
 */
export async function reserveStay(
  db: PrismaClient,
  userId: string,
  input: BookingInput,
  now: Date = new Date(),
): Promise<ReserveResult> {
  const property = await db.property.findUnique({
    where: { id: input.propertyId },
    select: { id: true, nightlyRateCents: true, maxGuests: true, isActive: true },
  });
  if (!property || !property.isActive) {
    return fail("PROPERTY_UNAVAILABLE", "This stay is no longer available to book.");
  }
  if (input.guests > property.maxGuests) {
    return fail("GUEST_LIMIT", `This stay sleeps up to ${property.maxGuests} guests.`);
  }

  const nights = nightsBetween(input.checkIn, input.checkOut);

  // Experiences: must be active, linked to THIS property, and fit the party.
  const lines: { experienceId: string; guests: number; unitPriceCents: number; totalCents: number }[] = [];
  if (input.experiences.length > 0) {
    const ids = input.experiences.map((e) => e.experienceId);
    const [experiences, links] = await Promise.all([
      db.experience.findMany({
        where: { id: { in: ids }, isActive: true },
        select: { id: true, pricePerGuestCents: true, maxGuests: true },
      }),
      db.propertyExperience.findMany({
        where: { propertyId: property.id, experienceId: { in: ids } },
        select: { experienceId: true },
      }),
    ]);
    const byId = new Map(experiences.map((e) => [e.id, e]));
    const linked = new Set(links.map((l) => l.experienceId));

    for (const item of input.experiences) {
      const experience = byId.get(item.experienceId);
      if (!experience || !linked.has(item.experienceId)) {
        return fail("INVALID_EXPERIENCE", "One of the selected experiences is not available with this stay.");
      }
      if (item.guests > input.guests || item.guests > experience.maxGuests) {
        return fail(
          "INVALID_EXPERIENCE",
          `An experience you selected hosts up to ${Math.min(experience.maxGuests, input.guests)} guests.`,
        );
      }
      lines.push({
        experienceId: experience.id,
        guests: item.guests,
        unitPriceCents: experience.pricePerGuestCents,
        totalCents: experience.pricePerGuestCents * item.guests,
      });
    }
  }

  const quote = calculateQuote({
    nightlyRateCents: property.nightlyRateCents,
    nights,
    experiences: lines.map((l) => ({ pricePerGuestCents: l.unitPriceCents, guests: l.guests })),
  });

  const checkIn = isoToUtcDate(input.checkIn);
  const checkOut = isoToUtcDate(input.checkOut);
  const holdExpiresAt = holdDeadline(now);

  // A reference collision (1 in ~10^9) simply retries with a new reference.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const outcome = await db.$transaction(
        async (tx): Promise<TxOutcome> => {
          // 1. Free any dead holds on this property so they stop blocking the calendar.
          await expireStaleHolds(tx, { propertyId: property.id, now });

          // 2. Cap how many live holds one account may keep open.
          const liveHolds = await tx.booking.count({
            where: { userId, status: BookingStatus.PENDING, holdExpiresAt: { gt: now } },
          });
          if (liveHolds >= MAX_ACTIVE_HOLDS_PER_USER) return { kind: "too_many_holds" };

          // 3. Friendly pre-check. The EXCLUDE constraint below is what actually guarantees safety.
          const clash = await tx.booking.findFirst({
            where: {
              propertyId: property.id,
              status: { in: [...INVENTORY_STATUSES] },
              checkIn: { lt: checkOut },
              checkOut: { gt: checkIn },
            },
            select: { id: true },
          });
          if (clash) return { kind: "taken" };

          // 4. Insert the hold and its experience lines atomically.
          const created = await tx.booking.create({
            data: {
              reference: generateReference(),
              userId,
              propertyId: property.id,
              checkIn,
              checkOut,
              nights,
              guests: input.guests,
              status: BookingStatus.PENDING,
              holdExpiresAt,
              currency: "USD",
              staySubtotalCents: quote.staySubtotalCents,
              experiencesSubtotalCents: quote.experiencesSubtotalCents,
              serviceFeeCents: quote.serviceFeeCents,
              taxCents: quote.taxCents,
              totalCents: quote.totalCents,
              specialRequests: input.specialRequests ? input.specialRequests : null,
              experiences: { create: lines },
            },
            select: { id: true, reference: true, propertyId: true, holdExpiresAt: true, totalCents: true },
          });

          return {
            kind: "created",
            booking: {
              id: created.id,
              reference: created.reference,
              propertyId: created.propertyId,
              holdExpiresAt: created.holdExpiresAt ?? holdExpiresAt,
              totalCents: created.totalCents,
            },
          };
        },
        // Supabase can be a few hundred ms away; the default 5 s is too tight for 4 round trips.
        { maxWait: 10_000, timeout: 20_000 },
      );

      if (outcome.kind === "created") return { ok: true, booking: outcome.booking };
      if (outcome.kind === "too_many_holds") {
        return fail(
          "TOO_MANY_HOLDS",
          `You already have ${MAX_ACTIVE_HOLDS_PER_USER} reservations waiting for confirmation. Confirm or release one first.`,
        );
      }
      return fail("DATES_TAKEN", "Those dates were just taken. Please choose different dates.");
    } catch (error) {
      if (isExclusionViolation(error)) {
        return fail("DATES_TAKEN", "Those dates were just taken. Please choose different dates.");
      }
      if (isUniqueViolation(error)) continue;
      throw error;
    }
  }

  return fail("TRY_AGAIN", "We could not complete your reservation. Please try again.");
}

// ───────────── confirm ─────────────

/**
 * PENDING -> CONFIRMED as ONE compare-and-set UPDATE: it only matches while the row is
 * still this guest's, still PENDING and still inside its hold window. Double-clicks and
 * an expiry racing the click both resolve cleanly, with no read-then-write gap.
 */
export async function confirmReservation(
  db: PrismaClient,
  userId: string,
  reference: string,
  now: Date = new Date(),
): Promise<ConfirmResult> {
  if (!canTransition("PENDING", "CONFIRMED")) throw new Error("Status map no longer allows PENDING -> CONFIRMED");

  const updated = await db.booking.updateMany({
    where: { reference, userId, status: BookingStatus.PENDING, holdExpiresAt: { gt: now } },
    data: { status: BookingStatus.CONFIRMED, holdExpiresAt: null },
  });
  if (updated.count === 1) return { ok: true, alreadyConfirmed: false };

  const existing = await db.booking.findFirst({
    where: { reference, userId },
    select: { id: true, status: true, propertyId: true, cancellationReason: true },
  });
  if (!existing) return fail("NOT_FOUND", "We could not find that reservation.");

  if (existing.status === BookingStatus.CONFIRMED) return { ok: true, alreadyConfirmed: true };

  if (existing.status === BookingStatus.PENDING) {
    // Past its window but not yet swept: release it now so the dates free up immediately.
    await expireStaleHolds(db, { propertyId: existing.propertyId, now });
    return fail("HOLD_EXPIRED", "Your hold on these dates has expired. Please choose your dates again.");
  }

  if (existing.status === BookingStatus.CANCELLED && existing.cancellationReason === HOLD_EXPIRED_REASON) {
    return fail("HOLD_EXPIRED", "Your hold on these dates has expired. Please choose your dates again.");
  }

  return fail("INVALID_STATE", "This reservation can no longer be confirmed.");
}

// ───────────── cancel / release ─────────────

/**
 * Guest-initiated cancellation. PENDING holds are simply released; CONFIRMED stays must
 * be inside the property's free-cancellation window (getCancellationPolicy). The UPDATE
 * re-asserts the status it read, so a concurrent change loses instead of being overwritten.
 */
export async function cancelReservation(
  db: PrismaClient,
  userId: string,
  reference: string,
  reason: string | undefined,
  now: Date = new Date(),
): Promise<CancelResult> {
  const booking = await db.booking.findFirst({
    where: { reference, userId },
    select: { id: true, status: true, checkIn: true, propertyId: true },
  });
  if (!booking) return fail("NOT_FOUND", "We could not find that reservation.");

  if (!canTransition(booking.status, "CANCELLED")) {
    return fail("INVALID_STATE", "This reservation can no longer be cancelled.");
  }

  const property = await db.property.findUnique({
    where: { id: booking.propertyId },
    select: { freeCancellationDays: true },
  });

  const policy = getCancellationPolicy(
    {
      status: booking.status,
      checkIn: booking.checkIn,
      freeCancellationDays: property?.freeCancellationDays ?? 0,
    },
    now,
  );
  if (!policy.canCancel) {
    return fail("CANCELLATION_NOT_ALLOWED", policy.reason ?? "This reservation cannot be cancelled online.");
  }

  const wasConfirmed = booking.status === BookingStatus.CONFIRMED;
  const updated = await db.booking.updateMany({
    where: { id: booking.id, userId, status: booking.status },
    data: {
      status: BookingStatus.CANCELLED,
      holdExpiresAt: null,
      cancelledAt: now,
      cancellationReason: reason ? reason : wasConfirmed ? "Cancelled by guest" : "Released by guest",
    },
  });
  if (updated.count !== 1) {
    return fail("INVALID_STATE", "This reservation changed while you were cancelling. Please refresh and try again.");
  }

  return { ok: true, wasConfirmed };
}
