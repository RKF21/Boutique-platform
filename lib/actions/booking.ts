"use server";

import { after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import {
  cancelReservation,
  confirmReservation,
  reserveStay,
  type BookingErrorCode,
} from "@/lib/booking/service";
import { notifyBooking } from "@/lib/email/notify";
import { bookingInputSchema, cancelBookingSchema, confirmBookingSchema } from "@/lib/validation/booking";

/**
 * The only door the browser has into the booking engine. Each action does the same four
 * things in the same order: authenticate, validate with zod, delegate to lib/booking/service
 * (which owns the rules and talks to Postgres), then fire emails AFTER the response.
 * Failures come back as data, never as thrown errors, so the UI can always show a friendly line.
 */

type Failure = {
  ok: false;
  code: BookingErrorCode | "UNAUTHENTICATED" | "INVALID_INPUT";
  message: string;
  fieldErrors?: Record<string, string>;
};

export type CreateBookingResult = { ok: true; reference: string; holdExpiresAt: string } | Failure;
export type ConfirmBookingResult = { ok: true; alreadyConfirmed: boolean } | Failure;
export type CancelBookingResult = { ok: true; wasConfirmed: boolean } | Failure;

const SIGN_IN_MESSAGE = "Please sign in to continue.";
const GENERIC_MESSAGE = "Something went wrong on our side. Please try again in a moment.";

function invalid(error: z.ZodError): Failure {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    fieldErrors[key] ??= issue.message;
  }
  const first = error.issues[0]?.message ?? "Please check your details.";
  return { ok: false, code: "INVALID_INPUT", message: first, fieldErrors };
}

export async function createBooking(input: unknown): Promise<CreateBookingResult> {
  try {
    const session = await getSession();
    if (!session) return { ok: false, code: "UNAUTHENTICATED", message: SIGN_IN_MESSAGE };

    const parsed = bookingInputSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);

    const result = await reserveStay(prisma, session.user.id, parsed.data);
    if (!result.ok) return result;

    return {
      ok: true,
      reference: result.booking.reference,
      holdExpiresAt: result.booking.holdExpiresAt.toISOString(),
    };
  } catch (error) {
    console.error("[booking] createBooking failed", error);
    return { ok: false, code: "TRY_AGAIN", message: GENERIC_MESSAGE };
  }
}

export async function confirmBooking(input: unknown): Promise<ConfirmBookingResult> {
  try {
    const session = await getSession();
    if (!session) return { ok: false, code: "UNAUTHENTICATED", message: SIGN_IN_MESSAGE };

    const parsed = confirmBookingSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);

    const result = await confirmReservation(prisma, session.user.id, parsed.data.reference);
    if (!result.ok) return result;

    if (!result.alreadyConfirmed) {
      const { reference } = parsed.data;
      after(async () => {
        await notifyBooking(reference, "confirmation");
      });
    }
    return result;
  } catch (error) {
    console.error("[booking] confirmBooking failed", error);
    return { ok: false, code: "TRY_AGAIN", message: GENERIC_MESSAGE };
  }
}

export async function cancelBooking(input: unknown): Promise<CancelBookingResult> {
  try {
    const session = await getSession();
    if (!session) return { ok: false, code: "UNAUTHENTICATED", message: SIGN_IN_MESSAGE };

    const parsed = cancelBookingSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);

    const result = await cancelReservation(prisma, session.user.id, parsed.data.reference, parsed.data.reason);
    if (!result.ok) return result;

    // Releasing an unconfirmed hold needs no email; cancelling a confirmed stay does.
    if (result.wasConfirmed) {
      const { reference } = parsed.data;
      after(async () => {
        await notifyBooking(reference, "cancellation");
      });
    }
    return result;
  } catch (error) {
    console.error("[booking] cancelBooking failed", error);
    return { ok: false, code: "TRY_AGAIN", message: GENERIC_MESSAGE };
  }
}
