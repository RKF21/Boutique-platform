"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { createReview, type GuestErrorCode } from "@/lib/guest/service";
import { reviewInputSchema } from "@/lib/validation/review";

/**
 * Submit a verified review. The author and the property are never read from the client:
 * the booking id is resolved against the signed-in guest's own reservations on the server.
 */

type Failure = {
  ok: false;
  code: GuestErrorCode | "UNAUTHENTICATED" | "INVALID_INPUT";
  message: string;
  fieldErrors?: Record<string, string>;
};

export type SubmitReviewResult = { ok: true } | Failure;

export async function submitReview(input: unknown): Promise<SubmitReviewResult> {
  try {
    const session = await getSession();
    if (!session) return { ok: false, code: "UNAUTHENTICATED", message: "Please sign in to leave a review." };

    const parsed = reviewInputSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "form";
        fieldErrors[key] ??= issue.message;
      }
      return {
        ok: false,
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check your review.",
        fieldErrors,
      };
    }

    const result = await createReview(prisma, session.user.id, parsed.data);
    if (!result.ok) return result;

    // New ratings change the stay page, the cards on /stays and the guest's own trips.
    revalidatePath(`/stays/${result.propertySlug}`);
    revalidatePath("/stays");
    revalidatePath("/trips");
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    console.error("[reviews] submitReview failed", error);
    return { ok: false, code: "TRY_AGAIN", message: "Could not save your review. Please try again." };
  }
}
