import { prisma } from "@/lib/prisma";
import { blockingBookingWhere } from "@/lib/booking/hold";
import { isoToUtcDate, todayIso, type DateRangeIso } from "@/lib/booking/dates";

/**
 * Dates a stay cannot be booked for, as bare yyyy-mm-dd ranges: [from, to) per booking.
 * No guest identity ever leaves this function. Confirmed stays and LIVE holds block;
 * an expired hold stops blocking the instant it expires, even before it is swept.
 */
export async function getBlockedRanges(propertyId: string, now: Date = new Date()): Promise<DateRangeIso[]> {
  const rows = await prisma.booking.findMany({
    where: {
      propertyId,
      checkOut: { gt: isoToUtcDate(todayIso(now)) },
      ...blockingBookingWhere(now),
    },
    orderBy: { checkIn: "asc" },
    take: 300,
    select: { checkIn: true, checkOut: true },
  });

  return rows.map((row) => ({
    from: row.checkIn.toISOString().slice(0, 10),
    to: row.checkOut.toISOString().slice(0, 10),
  }));
}
