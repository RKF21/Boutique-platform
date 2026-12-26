import { prisma } from "@/lib/prisma";
import type { BookingStatus } from "@/generated/prisma/client";
import type { Quote } from "@/lib/pricing";

/**
 * One reservation with everything the confirmation page and the emails render.
 * Lean scalar lookups, no `include`, and calendar dates as yyyy-mm-dd strings so
 * the object is serialisable and timezone-proof.
 */
export type BookingDetail = {
  id: string;
  reference: string;
  status: BookingStatus;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  holdExpiresAt: Date | null;
  specialRequests: string | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  createdAt: Date;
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
  };
  guest: { id: string; name: string; email: string };
  experiences: { id: string; title: string; guests: number; unitPriceCents: number; totalCents: number }[];
};

export type BookingViewer = { userId: string; isAdmin: boolean };

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Owners see their own reservations; HOST_ADMIN sees any. Returns null when not visible. */
export async function getBookingDetail(reference: string, viewer: BookingViewer): Promise<BookingDetail | null> {
  const booking = await prisma.booking.findFirst({
    where: { reference, ...(viewer.isAdmin ? {} : { userId: viewer.userId }) },
  });
  if (!booking) return null;

  const [property, guest, lines] = await Promise.all([
    prisma.property.findUnique({
      where: { id: booking.propertyId },
      select: {
        id: true,
        slug: true,
        name: true,
        destination: true,
        country: true,
        heroImage: true,
        nightlyRateCents: true,
        freeCancellationDays: true,
      },
    }),
    prisma.user.findUnique({ where: { id: booking.userId }, select: { id: true, name: true, email: true } }),
    prisma.bookingExperience.findMany({
      where: { bookingId: booking.id },
      select: { experienceId: true, guests: true, unitPriceCents: true, totalCents: true },
    }),
  ]);
  if (!property || !guest) return null;

  const experienceRows =
    lines.length > 0
      ? await prisma.experience.findMany({
          where: { id: { in: lines.map((l) => l.experienceId) } },
          select: { id: true, title: true },
        })
      : [];
  const titles = new Map(experienceRows.map((e) => [e.id, e.title]));

  return {
    id: booking.id,
    reference: booking.reference,
    status: booking.status,
    checkIn: iso(booking.checkIn),
    checkOut: iso(booking.checkOut),
    nights: booking.nights,
    guests: booking.guests,
    holdExpiresAt: booking.holdExpiresAt,
    specialRequests: booking.specialRequests,
    cancelledAt: booking.cancelledAt,
    cancellationReason: booking.cancellationReason,
    createdAt: booking.createdAt,
    quote: {
      nights: booking.nights,
      staySubtotalCents: booking.staySubtotalCents,
      experiencesSubtotalCents: booking.experiencesSubtotalCents,
      serviceFeeCents: booking.serviceFeeCents,
      taxCents: booking.taxCents,
      totalCents: booking.totalCents,
    },
    property,
    guest,
    experiences: lines.map((l) => ({
      id: l.experienceId,
      title: titles.get(l.experienceId) ?? "Experience",
      guests: l.guests,
      unitPriceCents: l.unitPriceCents,
      totalCents: l.totalCents,
    })),
  };
}
