import { prisma } from "@/lib/prisma";
import { BookingStatus } from "@/generated/prisma/client";
import { addDaysIso, isoToUtcDate, todayIso } from "@/lib/booking/dates";
import { expireStaleHolds } from "@/lib/booking/hold";

/**
 * Everything the operator console renders, in one round of lean queries.
 * expireStaleHolds() runs FIRST so a lapsed hold shows as Cancelled, never as a live Pending
 * row the host could try to confirm. Dates are yyyy-mm-dd strings and timestamps are ISO
 * strings, so the result crosses the server/client boundary without surprises.
 */

export const ADMIN_RESERVATION_LIMIT = 500;
const OCCUPANCY_WINDOW_DAYS = 30;

export type AdminReservationRow = {
  id: string;
  reference: string;
  status: BookingStatus;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  totalCents: number;
  createdAt: string;
  holdExpiresAt: string | null;
  guestName: string;
  guestEmail: string;
  propertyName: string;
  propertySlug: string;
};

export type AdminKpis = {
  /** Confirmed + checked-in + completed stays. Pending holds and cancellations are not revenue. */
  revenueCents: number;
  /** Pending + confirmed + checked-in. */
  activeBookings: number;
  /** Booked nights / available nights across live stays for the next 30 days. */
  occupancyPct: number;
  /** Of reservations that are no longer pending, the share that were confirmed or beyond. */
  confirmedRatePct: number;
  totalProperties: number;
  liveProperties: number;
  totalExperiences: number;
};

export type AdminProperty = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: "BOUTIQUE_HOTEL" | "PRIVATE_VILLA" | "RESORT";
  destination: string;
  country: string;
  nightlyRateCents: number;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  sizeSqm: number;
  architect: string | null;
  yearBuilt: number | null;
  amenities: string[];
  heroImage: string;
  gallery: string[];
  freeCancellationDays: number;
  isActive: boolean;
  isFeatured: boolean;
  experienceIds: string[];
};

export type AdminExperience = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: "CULINARY" | "ARCHITECTURE" | "MARITIME" | "WELLNESS" | "CULTURE";
  destination: string;
  durationMinutes: number;
  pricePerGuestCents: number;
  maxGuests: number;
  image: string;
  isActive: boolean;
  propertyIds: string[];
};

export type AdminDashboard = {
  kpis: AdminKpis;
  reservations: AdminReservationRow[];
  reservationsCapped: boolean;
  /** Passed down so client components never import a runtime value from this server module. */
  reservationLimit: number;
  properties: AdminProperty[];
  experiences: AdminExperience[];
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

function groupLinks(rows: { propertyId: string; experienceId: string }[]) {
  const byProperty = new Map<string, string[]>();
  const byExperience = new Map<string, string[]>();
  for (const row of rows) {
    byProperty.set(row.propertyId, [...(byProperty.get(row.propertyId) ?? []), row.experienceId]);
    byExperience.set(row.experienceId, [...(byExperience.get(row.experienceId) ?? []), row.propertyId]);
  }
  return { byProperty, byExperience };
}

/** Booked nights inside [today, today + 30) for stays that really occupy the calendar. */
function occupiedNights(
  stays: { checkIn: Date; checkOut: Date }[],
  windowStart: string,
  windowEnd: string,
): number {
  const start = isoToUtcDate(windowStart).getTime();
  const end = isoToUtcDate(windowEnd).getTime();
  let nights = 0;
  for (const stay of stays) {
    const from = Math.max(stay.checkIn.getTime(), start);
    const to = Math.min(stay.checkOut.getTime(), end);
    if (to > from) nights += Math.round((to - from) / 86_400_000);
  }
  return nights;
}

export async function getAdminDashboard(): Promise<AdminDashboard> {
  await expireStaleHolds(prisma);

  const today = todayIso();
  const windowEnd = addDaysIso(today, OCCUPANCY_WINDOW_DAYS);

  const [
    bookingRows,
    revenue,
    statusGroups,
    windowStays,
    propertyRows,
    experienceRows,
    linkRows,
  ] = await Promise.all([
    prisma.booking.findMany({
      orderBy: { createdAt: "desc" },
      take: ADMIN_RESERVATION_LIMIT + 1,
      select: {
        id: true,
        reference: true,
        userId: true,
        propertyId: true,
        status: true,
        checkIn: true,
        checkOut: true,
        nights: true,
        guests: true,
        totalCents: true,
        createdAt: true,
        holdExpiresAt: true,
      },
    }),
    prisma.booking.aggregate({
      _sum: { totalCents: true },
      where: {
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN, BookingStatus.COMPLETED] },
      },
    }),
    prisma.booking.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.booking.findMany({
      where: {
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
        checkIn: { lt: isoToUtcDate(windowEnd) },
        checkOut: { gt: isoToUtcDate(today) },
      },
      select: { checkIn: true, checkOut: true },
    }),
    prisma.property.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        tagline: true,
        description: true,
        category: true,
        destination: true,
        country: true,
        nightlyRateCents: true,
        maxGuests: true,
        bedrooms: true,
        bathrooms: true,
        sizeSqm: true,
        architect: true,
        yearBuilt: true,
        amenities: true,
        heroImage: true,
        gallery: true,
        freeCancellationDays: true,
        isActive: true,
        isFeatured: true,
      },
    }),
    prisma.experience.findMany({
      orderBy: [{ destination: "asc" }, { title: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        description: true,
        category: true,
        destination: true,
        durationMinutes: true,
        pricePerGuestCents: true,
        maxGuests: true,
        image: true,
        isActive: true,
      },
    }),
    prisma.propertyExperience.findMany({ select: { propertyId: true, experienceId: true } }),
  ]);

  const capped = bookingRows.length > ADMIN_RESERVATION_LIMIT;
  const visible = capped ? bookingRows.slice(0, ADMIN_RESERVATION_LIMIT) : bookingRows;

  const guestIds = Array.from(new Set(visible.map((b) => b.userId)));
  const guests = guestIds.length
    ? await prisma.user.findMany({
        where: { id: { in: guestIds } },
        select: { id: true, name: true, email: true },
      })
    : [];
  const guestById = new Map(guests.map((g) => [g.id, g]));
  const propertyById = new Map(propertyRows.map((p) => [p.id, p]));

  const reservations: AdminReservationRow[] = visible.map((b) => ({
    id: b.id,
    reference: b.reference,
    status: b.status,
    checkIn: iso(b.checkIn),
    checkOut: iso(b.checkOut),
    nights: b.nights,
    guests: b.guests,
    totalCents: b.totalCents,
    createdAt: b.createdAt.toISOString(),
    holdExpiresAt: b.holdExpiresAt ? b.holdExpiresAt.toISOString() : null,
    guestName: guestById.get(b.userId)?.name ?? "Guest",
    guestEmail: guestById.get(b.userId)?.email ?? "",
    propertyName: propertyById.get(b.propertyId)?.name ?? "Removed stay",
    propertySlug: propertyById.get(b.propertyId)?.slug ?? "",
  }));

  const count = (status: BookingStatus) => statusGroups.find((g) => g.status === status)?._count._all ?? 0;
  const pending = count(BookingStatus.PENDING);
  const confirmed = count(BookingStatus.CONFIRMED);
  const checkedIn = count(BookingStatus.CHECKED_IN);
  const completed = count(BookingStatus.COMPLETED);
  const cancelled = count(BookingStatus.CANCELLED);

  const decided = confirmed + checkedIn + completed + cancelled;
  const liveProperties = propertyRows.filter((p) => p.isActive).length;
  const availableNights = liveProperties * OCCUPANCY_WINDOW_DAYS;
  const booked = occupiedNights(windowStays, today, windowEnd);

  const kpis: AdminKpis = {
    revenueCents: revenue._sum.totalCents ?? 0,
    activeBookings: pending + confirmed + checkedIn,
    occupancyPct: availableNights > 0 ? Math.min(100, Math.round((booked / availableNights) * 100)) : 0,
    confirmedRatePct: decided > 0 ? Math.round(((confirmed + checkedIn + completed) / decided) * 100) : 0,
    totalProperties: propertyRows.length,
    liveProperties,
    totalExperiences: experienceRows.length,
  };

  const { byProperty, byExperience } = groupLinks(linkRows);

  return {
    kpis,
    reservations,
    reservationsCapped: capped,
    reservationLimit: ADMIN_RESERVATION_LIMIT,
    properties: propertyRows.map((p) => ({ ...p, experienceIds: byProperty.get(p.id) ?? [] })),
    experiences: experienceRows.map((e) => ({ ...e, propertyIds: byExperience.get(e.id) ?? [] })),
  };
}
