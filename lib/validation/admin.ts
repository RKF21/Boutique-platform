import { z } from "zod";
import { MAX_GUESTS } from "@/lib/validation/booking";
import { referenceSchema } from "@/lib/validation/booking";

/**
 * Operator-console schemas. Imported by the admin forms (client-side field errors) and by
 * lib/actions/admin.ts (the authoritative check). Enum values are plain string tuples, not
 * Prisma imports, so this file stays safe to bundle for the browser.
 */

export const PROPERTY_CATEGORIES = ["BOUTIQUE_HOTEL", "PRIVATE_VILLA", "RESORT"] as const;
export const EXPERIENCE_CATEGORIES = ["CULINARY", "ARCHITECTURE", "MARITIME", "WELLNESS", "CULTURE"] as const;
export const BOOKING_STATUSES = ["PENDING", "CONFIRMED", "CHECKED_IN", "COMPLETED", "CANCELLED"] as const;

/**
 * next.config.ts only whitelists these hosts for next/image. A URL from any other host would
 * crash the page in development, so the console refuses it up front. Add a host here AND in
 * next.config.ts `images.remotePatterns` together.
 */
export const ALLOWED_IMAGE_HOSTS: readonly string[] = ["images.unsplash.com"];

export function isAllowedImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ALLOWED_IMAGE_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
}

const imageUrl = z
  .string("Add an image URL")
  .trim()
  .max(600, "That URL is too long")
  .refine(isAllowedImageUrl, `Use an https image from ${ALLOWED_IMAGE_HOSTS.join(", ")}`);

const id = z.string().trim().min(1).max(64);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .optional()
    .transform((value) => (value ? value : undefined));

const int = (label: string, min: number, max: number) =>
  z
    .number(`Enter ${label}`)
    .int(`${label[0]!.toUpperCase()}${label.slice(1)} must be a whole number`)
    .min(min, `Minimum is ${min}`)
    .max(max, `Maximum is ${max}`);

const unique = <T>(values: readonly T[]): T[] => Array.from(new Set(values));

// ───────────── reservations ─────────────

export const reservationStatusSchema = z.object({
  reference: referenceSchema,
  to: z.enum(BOOKING_STATUSES),
  reason: z
    .string()
    .trim()
    .max(200, "Keep the note under 200 characters")
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export type ReservationStatusInput = z.output<typeof reservationStatusSchema>;

// ───────────── stays ─────────────

export const propertyInputSchema = z.object({
  /** Present when editing. The slug is NEVER editable, so shared links never break. */
  id: id.optional(),
  name: z.string().trim().min(3, "Enter the stay's name").max(80, "Keep the name under 80 characters"),
  tagline: z.string().trim().min(8, "Write a short tagline").max(140, "Keep the tagline under 140 characters"),
  description: z
    .string()
    .trim()
    .min(40, "Write at least 40 characters")
    .max(4000, "Keep the description under 4000 characters"),
  category: z.enum(PROPERTY_CATEGORIES, "Choose a stay type"),
  destination: z.string().trim().min(2, "Enter a destination").max(60),
  country: z.string().trim().min(2, "Enter a country").max(60),
  nightlyRateUsd: int("a nightly rate in whole dollars", 25, 25_000),
  maxGuests: int("a guest capacity", 1, MAX_GUESTS),
  bedrooms: int("the bedroom count (0 for a studio)", 0, 30),
  bathrooms: int("the bathroom count", 1, 30),
  sizeSqm: int("the interior size in m²", 10, 5000),
  architect: optionalText(80),
  yearBuilt: z
    .number("Enter a year")
    .int("Enter a year")
    .min(1400, "Enter a year after 1400")
    .max(new Date().getFullYear() + 3, "That year is too far ahead")
    .optional(),
  amenities: z
    .array(z.string().trim().min(1).max(40, "Keep each amenity under 40 characters"))
    .min(1, "Add at least one amenity")
    .max(24, "Up to 24 amenities")
    .transform(unique),
  heroImage: imageUrl,
  gallery: z.array(imageUrl).max(12, "Up to 12 gallery images").transform(unique),
  freeCancellationDays: int("the free-cancellation window in days", 0, 60),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  /** Experiences guests can add to this stay at checkout. */
  experienceIds: z.array(id).max(30).transform(unique),
});

export type PropertyInput = z.output<typeof propertyInputSchema>;

// ───────────── experiences ─────────────

export const experienceInputSchema = z.object({
  id: id.optional(),
  title: z.string().trim().min(3, "Enter a title").max(90, "Keep the title under 90 characters"),
  summary: z.string().trim().min(10, "Write a one-line summary").max(160, "Keep the summary under 160 characters"),
  description: z
    .string()
    .trim()
    .min(40, "Write at least 40 characters")
    .max(3000, "Keep the description under 3000 characters"),
  category: z.enum(EXPERIENCE_CATEGORIES, "Choose a category"),
  destination: z.string().trim().min(2, "Enter a destination").max(60),
  durationMinutes: int("a duration in minutes", 15, 1440),
  pricePerGuestUsd: int("a price per guest in whole dollars", 5, 10_000),
  maxGuests: int("a guest capacity", 1, MAX_GUESTS),
  image: imageUrl,
  isActive: z.boolean(),
  /** Stays this experience can be attached to. */
  propertyIds: z.array(id).max(60).transform(unique),
});

export type ExperienceInput = z.output<typeof experienceInputSchema>;

export const toggleActiveSchema = z.object({
  id,
  isActive: z.boolean(),
});
