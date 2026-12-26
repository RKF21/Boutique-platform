import { prisma } from "@/lib/prisma";
import { BookingStatus } from "@/generated/prisma/client";
import { todayIso } from "@/lib/booking/dates";
import { expireStaleHolds } from "@/lib/booking/hold";
import type { Quote } from "@/lib/pricing";

/**
 * The guest's whole itinerary in four lean queries (bookings, stays, experience lines,
 * reviews), joined in memory. Calendar dates are yyyy-mm-dd strings.
 */

export type TripReview = { rating: number; title: string | null; body: string };

export type TripItem = {
  id: string;
  reference: string;
  status: BookingStatus;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  holdExpiresAt: Date | null;
  specialRequests: string | null;
  cancellationReason: string | null;
  quote: Quote;
  property: {
    id: string;
    slug: string;
    name: string;
    destination: string;
    country: string;
    heroImage: string;
    nightlyRateCents: number;
    freeCancellationDays: number;
    isActive: boolean;
  };
  experiences: { id: string; title: string; guests: number; unitPriceCents: number; totalCents: number }[];
  review: TripReview | null;
  /** upcoming = a live hold, or a stay that has not ended; past = finished or cancelled. */
  phase: "upcoming" | "past";
};

export type Trips = { upcoming: TripItem[]; past: TripItem[] };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const MAX_TRIPS = 100;

export async function getTrips(userId: string): Promise<Trips> {
  // A hold that lapsed while the guest was away must read as released, not as pending.
  await expireStaleHolds(prisma);

  const bookings = await prisma.booking.findMany({
    where: { userId },
    orderBy: { checkIn: "desc" },
    take: MAX_TRIPS,
  });
  if (bookings.length === 0) return { upcoming: [], past: [] };

  const bookingIds = bookings.map((b) => b.id);
  const propertyIds = Array.from(new Set(bookings.map((b) => b.propertyId)));

  const [properties, lines, reviews] = await Promise.all([
    prisma.property.findMany({
      where: { id: { in: propertyIds } },
      select: {
        id: true,
        slug: true,
        name: true,
        destination: true,
        country: true,
        heroImage: true,
        nightlyRateCents: true,
        freeCancellationDays: true,
        isActive: true,
      },
    }),
    prisma.bookingExperience.findMany({
      where: { bookingId: { in: bookingIds } },
      select: { bookingId: true, experienceId: true, guests: true, unitPriceCents: true, totalCents: true },
    }),
    prisma.review.findMany({
      where: { bookingId: { in: bookingIds } },
      select: { bookingId: true, rating: true, title: true, body: true },
    }),
  ]);

  const experienceIds = Array.from(new Set(lines.map((l) => l.experienceId)));
  const experiences = experienceIds.length
    ? await prisma.experience.findMany({
        where: { id: { in: experienceIds } },
        select: { id: true, title: true },
      })
    : [];

  const propertyById = new Map(properties.map((p) => [p.id, p]));
  const titleById = new Map(experiences.map((e) => [e.id, e.title]));
  const reviewByBooking = new Map(reviews.map((r) => [r.bookingId, r]));
  const linesByBooking = new Map<string, typeof lines>();
  for (const line of lines) {
    linesByBooking.set(line.bookingId, [...(linesByBooking.get(line.bookingId) ?? []), line]);
  }

  const today = todayIso();
  const items: TripItem[] = [];

  for (const b of bookings) {
    const property = propertyById.get(b.propertyId);
    if (!property) continue;

    const checkOut = iso(b.checkOut);
    const finished =
      b.status === BookingStatus.COMPLETED ||
      b.status === BookingStatus.CANCELLED ||
      // Still marked confirmed/checked-in after the departure date: the stay is over.
      ((b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.CHECKED_IN) && checkOut < today);

    const review = reviewByBooking.get(b.id);
    items.push({
      id: b.id,
      reference: b.reference,
      status: b.status,
      checkIn: iso(b.checkIn),
      checkOut,
      nights: b.nights,
      guests: b.guests,
      holdExpiresAt: b.holdExpiresAt,
      specialRequests: b.specialRequests,
      cancellationReason: b.cancellationReason,
      quote: {
        nights: b.nights,
        staySubtotalCents: b.staySubtotalCents,
        experiencesSubtotalCents: b.experiencesSubtotalCents,
        serviceFeeCents: b.serviceFeeCents,
        taxCents: b.taxCents,
        totalCents: b.totalCents,
      },
      property,
      experiences: (linesByBooking.get(b.id) ?? []).map((l) => ({
        id: l.experienceId,
        title: titleById.get(l.experienceId) ?? "Experience",
        guests: l.guests,
        unitPriceCents: l.unitPriceCents,
        totalCents: l.totalCents,
      })),
      review: review ? { rating: review.rating, title: review.title, body: review.body } : null,
      phase: finished ? "past" : "upcoming",
    });
  }

  return {
    // Soonest arrival first for what is coming; most recent first for history.
    upcoming: items.filter((i) => i.phase === "upcoming").sort((a, b) => a.checkIn.localeCompare(b.checkIn)),
    past: items.filter((i) => i.phase === "past").sort((a, b) => b.checkIn.localeCompare(a.checkIn)),
  };
}
