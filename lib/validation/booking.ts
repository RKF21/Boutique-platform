import { z } from "zod";
import { MAX_NIGHTS, nightsBetween, todayIso } from "@/lib/booking/dates";

/**
 * Shared by the booking widget (client-side sanity) and the Server Actions
 * (the real boundary). NOTE what is deliberately absent: any price. The client
 * sends WHAT it wants; the server decides what it costs.
 */

export const MAX_GUESTS = 20;
export const MAX_SPECIAL_REQUEST_LENGTH = 500;
export const MAX_EXPERIENCES_PER_BOOKING = 8;

const id = z.string().trim().min(1).max(64);

export const referenceSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^SLN-[A-Z0-9]{4,12}$/, "Invalid booking reference");

export const bookingInputSchema = z
  .object({
    propertyId: id,
    checkIn: z.iso.date("Choose a check-in date"),
    checkOut: z.iso.date("Choose a check-out date"),
    guests: z.number().int().min(1, "At least one guest").max(MAX_GUESTS),
    experiences: z
      .array(
        z.object({
          experienceId: id,
          guests: z.number().int().min(1).max(MAX_GUESTS),
        }),
      )
      .max(MAX_EXPERIENCES_PER_BOOKING)
      .default([]),
    specialRequests: z
      .string()
      .trim()
      .max(MAX_SPECIAL_REQUEST_LENGTH, `Keep requests under ${MAX_SPECIAL_REQUEST_LENGTH} characters`)
      .optional(),
  })
  .superRefine((value, ctx) => {
    const nights = nightsBetween(value.checkIn, value.checkOut);
    if (nights < 1) {
      ctx.addIssue({ code: "custom", path: ["checkOut"], message: "Check-out must be after check-in" });
    } else if (nights > MAX_NIGHTS) {
      ctx.addIssue({
        code: "custom",
        path: ["checkOut"],
        message: `Stays are limited to ${MAX_NIGHTS} nights online`,
      });
    }
    if (value.checkIn < todayIso()) {
      ctx.addIssue({ code: "custom", path: ["checkIn"], message: "Check-in cannot be in the past" });
    }
    const seen = new Set<string>();
    for (const item of value.experiences) {
      if (seen.has(item.experienceId)) {
        ctx.addIssue({ code: "custom", path: ["experiences"], message: "Each experience can only be added once" });
        break;
      }
      seen.add(item.experienceId);
    }
  });

export type BookingInput = z.output<typeof bookingInputSchema>;
/** What the widget builds (experiences and requests may be omitted). */
export type BookingInputDraft = z.input<typeof bookingInputSchema>;

export const confirmBookingSchema = z.object({ reference: referenceSchema });

export const cancelBookingSchema = z.object({
  reference: referenceSchema,
  reason: z.string().trim().max(200).optional(),
});
