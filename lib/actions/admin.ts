"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AuthorizationError, assertAdmin } from "@/lib/session";
import { transitionReservation } from "@/lib/booking/admin-service";
import type { BookingErrorCode } from "@/lib/booking/service";
import { notifyBooking } from "@/lib/email/notify";
import { upsertExperience, upsertProperty } from "@/lib/admin/catalog-service";
import {
  experienceInputSchema,
  propertyInputSchema,
  reservationStatusSchema,
  toggleActiveSchema,
} from "@/lib/validation/admin";

/**
 * The operator console's only door into the database. Prisma bypasses Supabase RLS, so EVERY
 * action below does the same five things in the same order:
 *   1. assertAdmin()  (valid session AND role === HOST_ADMIN, checked on the server)
 *   2. zod-parse the untrusted input
 *   3. do the write (compare-and-set / transaction)
 *   4. fire emails AFTER the response
 *   5. revalidate the public pages the change touches
 * Failures are returned as data; the UI never has to catch.
 */

export type AdminErrorCode =
  | BookingErrorCode
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "INVALID_INPUT"
  | "NOT_FOUND";

export type AdminFailure = {
  ok: false;
  code: AdminErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
};

const GENERIC_MESSAGE = "Something went wrong on our side. Please try again in a moment.";

async function guard(): Promise<AdminFailure | null> {
  try {
    await assertAdmin();
    return null;
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return error.code === "UNAUTHENTICATED"
        ? { ok: false, code: "UNAUTHENTICATED", message: "Please sign in to continue." }
        : { ok: false, code: "FORBIDDEN", message: "Only the house team can do that." };
    }
    throw error;
  }
}

function invalid(error: z.ZodError): AdminFailure {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    fieldErrors[key] ??= issue.message;
  }
  return {
    ok: false,
    code: "INVALID_INPUT",
    message: error.issues[0]?.message ?? "Please check the highlighted fields.",
    fieldErrors,
  };
}

function revalidatePublic(slug?: string): void {
  revalidatePath("/");
  revalidatePath("/stays");
  revalidatePath("/experiences");
  if (slug) revalidatePath(`/stays/${slug}`);
}

// ───────────── reservations ─────────────

export type UpdateReservationResult = { ok: true; from: string; to: string } | AdminFailure;

export async function updateReservationStatus(input: unknown): Promise<UpdateReservationResult> {
  try {
    const denied = await guard();
    if (denied) return denied;

    const parsed = reservationStatusSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);

    const { reference, to, reason } = parsed.data;
    const result = await transitionReservation(prisma, reference, to, { reason });
    if (!result.ok) return result;

    // The guest did not initiate these two moves, so they hear about them.
    if (to === "CONFIRMED" || to === "CANCELLED") {
      after(async () => {
        await notifyBooking(reference, to === "CONFIRMED" ? "confirmation" : "cancellation");
      });
    }
    revalidatePath("/trips");
    return { ok: true, from: result.from, to: result.to };
  } catch (error) {
    console.error("[admin] updateReservationStatus failed", error);
    return { ok: false, code: "TRY_AGAIN", message: GENERIC_MESSAGE };
  }
}

// ───────────── stays ─────────────

export type SaveResult = { ok: true; id: string; slug: string } | AdminFailure;
export type ToggleResult = { ok: true } | AdminFailure;

export async function saveProperty(input: unknown): Promise<SaveResult> {
  try {
    const denied = await guard();
    if (denied) return denied;

    const parsed = propertyInputSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);

    const result = await upsertProperty(prisma, parsed.data);
    if (!result.ok) return result;

    revalidatePublic(result.slug);
    return { ok: true, id: result.id, slug: result.slug };
  } catch (error) {
    console.error("[admin] saveProperty failed", error);
    return { ok: false, code: "TRY_AGAIN", message: GENERIC_MESSAGE };
  }
}

export async function setPropertyActive(input: unknown): Promise<ToggleResult> {
  try {
    const denied = await guard();
    if (denied) return denied;

    const parsed = toggleActiveSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);

    const updated = await prisma.property.updateMany({
      where: { id: parsed.data.id },
      data: { isActive: parsed.data.isActive },
    });
    if (updated.count === 0) return { ok: false, code: "NOT_FOUND", message: "That stay no longer exists." };

    revalidatePublic();
    return { ok: true };
  } catch (error) {
    console.error("[admin] setPropertyActive failed", error);
    return { ok: false, code: "TRY_AGAIN", message: GENERIC_MESSAGE };
  }
}

// ───────────── experiences ─────────────

export async function saveExperience(input: unknown): Promise<SaveResult> {
  try {
    const denied = await guard();
    if (denied) return denied;

    const parsed = experienceInputSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);

    const result = await upsertExperience(prisma, parsed.data);
    if (!result.ok) return result;

    revalidatePublic();
    return { ok: true, id: result.id, slug: result.slug };
  } catch (error) {
    console.error("[admin] saveExperience failed", error);
    return { ok: false, code: "TRY_AGAIN", message: GENERIC_MESSAGE };
  }
}

export async function setExperienceActive(input: unknown): Promise<ToggleResult> {
  try {
    const denied = await guard();
    if (denied) return denied;

    const parsed = toggleActiveSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);

    const updated = await prisma.experience.updateMany({
      where: { id: parsed.data.id },
      data: { isActive: parsed.data.isActive },
    });
    if (updated.count === 0) return { ok: false, code: "NOT_FOUND", message: "That experience no longer exists." };

    revalidatePublic();
    return { ok: true };
  } catch (error) {
    console.error("[admin] setExperienceActive failed", error);
    return { ok: false, code: "TRY_AGAIN", message: GENERIC_MESSAGE };
  }
}
