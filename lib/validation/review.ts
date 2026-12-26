import { z } from "zod";

export const MIN_REVIEW_LENGTH = 20;
export const MAX_REVIEW_LENGTH = 1500;
export const MAX_REVIEW_TITLE_LENGTH = 80;

/**
 * Shared by the review form (client sanity) and the Server Action (the real boundary).
 * Note what is absent: the property and the author. Both are derived from the booking
 * on the server, so a guest can never review a stay they did not take.
 */
export const reviewInputSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  rating: z
    .number("Choose a rating")
    .int("Choose a rating")
    .min(1, "Choose a rating")
    .max(5, "Choose a rating"),
  title: z
    .string()
    .trim()
    .max(MAX_REVIEW_TITLE_LENGTH, `Keep the title under ${MAX_REVIEW_TITLE_LENGTH} characters`)
    .optional()
    .transform((value) => (value ? value : undefined)),
  body: z
    .string()
    .trim()
    .min(MIN_REVIEW_LENGTH, `Share a little more (at least ${MIN_REVIEW_LENGTH} characters)`)
    .max(MAX_REVIEW_LENGTH, `Keep your review under ${MAX_REVIEW_LENGTH} characters`),
});

export type ReviewInput = z.output<typeof reviewInputSchema>;
export type ReviewInputDraft = z.input<typeof reviewInputSchema>;

export const favoriteInputSchema = z.object({
  propertyId: z.string().trim().min(1).max(64),
});
