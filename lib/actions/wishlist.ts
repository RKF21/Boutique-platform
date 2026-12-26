"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { toggleFavoriteFor, type GuestErrorCode } from "@/lib/guest/service";
import { favoriteInputSchema } from "@/lib/validation/review";

/**
 * Save / unsave a stay. Authenticates, validates, delegates to lib/guest/service.
 * Failures come back as data so the heart button can roll back and say why.
 */

export type ToggleFavoriteResult =
  | { ok: true; favorited: boolean }
  | { ok: false; code: GuestErrorCode | "UNAUTHENTICATED" | "INVALID_INPUT"; message: string };

export async function toggleFavorite(input: unknown): Promise<ToggleFavoriteResult> {
  try {
    const session = await getSession();
    if (!session) return { ok: false, code: "UNAUTHENTICATED", message: "Please sign in to save stays." };

    const parsed = favoriteInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, code: "INVALID_INPUT", message: "That stay could not be saved." };

    return await toggleFavoriteFor(prisma, session.user.id, parsed.data.propertyId);
  } catch (error) {
    console.error("[wishlist] toggleFavorite failed", error);
    return { ok: false, code: "TRY_AGAIN", message: "Could not update your wishlist. Please try again." };
  }
}
