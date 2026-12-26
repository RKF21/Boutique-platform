import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelStayButton, HoldPanel } from "@/components/booking/booking-actions";
import { PriceBreakdown } from "@/components/booking/price-breakdown";
import { PageMotion } from "@/components/motion/page-motion";
import { SafeImage } from "@/components/stays/safe-image";
import { buttonVariants } from "@/components/ui/button";
import { formatLongDate } from "@/lib/booking/dates";
import { expireStaleHolds, isHoldLive } from "@/lib/booking/hold";
import { getCancellationPolicy, STATUS_LABEL } from "@/lib/booking/status";
import { getBookingDetail } from "@/lib/data/bookings";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { referenceSchema } from "@/lib/validation/booking";

export const metadata: Metadata = { title: "Your reservation", robots: { index: false } };

type PageProps = { params: Promise<{ reference: string }> };

export default async function BookingPage({ params }: PageProps) {
  const { reference: rawReference } = await params;
  const session = await requireUser(`/booking/${rawReference}`);

  const parsed = referenceSchema.safeParse(rawReference);
  if (!parsed.success) notFound();

  const viewer = { userId: session.user.id, isAdmin: session.user.role === "HOST_ADMIN" };
  let booking = await getBookingDetail(parsed.data, viewer);
  if (!booking) notFound();

  // A hold that ran out while nobody was looking is released here, so the page tells the truth.
  if (booking.status === "PENDING" && !isHoldLive(booking)) {
    await expireStaleHolds(prisma, { propertyId: booking.property.id });
    booking = (await getBookingDetail(parsed.data, viewer)) ?? booking;
  }

  const isOwner = booking.guest.id === session.user.id;
  const holdLive = isHoldLive(booking);
  const policy = getCancellationPolicy({
    status: booking.status,
    checkIn: booking.checkIn,
    freeCancellationDays: booking.property.freeCancellationDays,
  });

  const expiredHold = booking.status === "CANCELLED" && booking.cancellationReason === "Hold expired";
  const heading = holdLive
    ? "Your dates are held."
    : booking.status === "CONFIRMED"
      ? "Your stay is confirmed."
      : expiredHold
        ? "This hold has expired."
        : booking.status === "CANCELLED"
          ? "This reservation is cancelled."
          : booking.status === "CHECKED_IN"
            ? "Welcome. Enjoy your stay."
            : "Thank you for staying with us.";

  return (
    <PageMotion>
      <div className="mx-auto min-h-svh max-w-6xl px-6 pb-24 pt-32 md:px-12">
        <p className="text-[0.7rem] uppercase tracking-[0.32em] text-bronze">
          Reservation {booking.reference} · {holdLive ? "Awaiting confirmation" : STATUS_LABEL[booking.status]}
        </p>
        <h1
          data-split="load"
          className="invisible mt-4 max-w-3xl font-display text-[clamp(2.5rem,7vw,5.5rem)] font-light leading-none tracking-tight"
        >
          {heading}
        </h1>

        <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-16">
          <section aria-label="Stay details" className="min-w-0">
            <div data-clip="load" className="relative aspect-[16/9] overflow-hidden rounded-sm">
              <SafeImage
                src={booking.property.heroImage}
                alt={booking.property.name}
                sizes="(min-width: 1024px) 60vw, 100vw"
                className="object-cover"
              />
            </div>

            <h2 className="mt-8 font-display text-4xl font-light">{booking.property.name}</h2>
            <p className="mt-1 text-muted-foreground">
              {booking.property.destination}, {booking.property.country}
            </p>

            <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-6 border-t border-border pt-8 sm:grid-cols-3">
              <div>
                <dt className="text-sm text-muted-foreground">Check-in</dt>
                <dd className="mt-1 font-display text-xl">{formatLongDate(booking.checkIn)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Check-out</dt>
                <dd className="mt-1 font-display text-xl">{formatLongDate(booking.checkOut)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Guests</dt>
                <dd className="mt-1 font-display text-xl">
                  {booking.guests}, {booking.nights} {booking.nights === 1 ? "night" : "nights"}
                </dd>
              </div>
            </dl>

            {booking.specialRequests ? (
              <p className="mt-8 max-w-xl text-sm leading-relaxed text-muted-foreground">
                <span className="text-foreground">Your requests: </span>
                {booking.specialRequests}
              </p>
            ) : null}

            {booking.experiences.length > 0 ? (
              <div className="mt-10 border-t border-border pt-8">
                <h3 className="text-sm text-muted-foreground">Experiences</h3>
                <ul className="mt-3 space-y-2">
                  {booking.experiences.map((e) => (
                    <li key={e.id} className="text-lg">
                      {e.title}
                      <span className="text-muted-foreground">
                        , {e.guests} {e.guests === 1 ? "guest" : "guests"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <aside aria-label="Reservation summary" className="space-y-6 lg:sticky lg:top-28 lg:self-start">
            {isOwner && holdLive && booking.holdExpiresAt ? (
              <HoldPanel
                reference={booking.reference}
                holdExpiresAt={booking.holdExpiresAt.toISOString()}
                propertySlug={booking.property.slug}
              />
            ) : null}

            {expiredHold ? (
              <div className="border border-border p-6">
                <p className="text-sm text-muted-foreground">
                  The 15 minute hold ended before the reservation was confirmed, so the dates were released.
                </p>
                <Link href={`/stays/${booking.property.slug}`} className={`${buttonVariants({ size: "lg" })} mt-5 h-11`}>
                  Choose dates again
                </Link>
              </div>
            ) : null}

            {booking.status === "CANCELLED" && !expiredHold ? (
              <div className="border border-border p-6 text-sm text-muted-foreground">
                {booking.cancellationReason ?? "Cancelled"}
                <div className="mt-5">
                  <Link href="/stays" className={`${buttonVariants({ size: "lg" })} h-11`}>
                    Find another stay
                  </Link>
                </div>
              </div>
            ) : null}

            <div className="border border-border p-6">
              <PriceBreakdown
                nightlyRateCents={booking.property.nightlyRateCents}
                quote={booking.quote}
                experiences={booking.experiences.map((e) => ({
                  title: e.title,
                  guests: e.guests,
                  totalCents: e.totalCents,
                }))}
              />
            </div>

            {booking.status === "CONFIRMED" ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {policy.canCancel && policy.freeUntil
                    ? `Free cancellation until ${formatLongDate(policy.freeUntil)}.`
                    : (policy.reason ?? "")}
                </p>
                {isOwner && policy.canCancel ? <CancelStayButton reference={booking.reference} /> : null}
                <Link href="/trips" className={`${buttonVariants({ variant: "outline", size: "lg" })} h-11 w-full`}>
                  Go to your trips
                </Link>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </PageMotion>
  );
}
