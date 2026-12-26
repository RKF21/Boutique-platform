import Link from "next/link";
import { CancelStayButton } from "@/components/booking/booking-actions";
import { PriceBreakdown } from "@/components/booking/price-breakdown";
import { StatusBadge } from "@/components/booking/status-badge";
import { ReviewForm } from "@/components/reviews/review-form";
import { SafeImage } from "@/components/stays/safe-image";
import { buttonVariants } from "@/components/ui/button";
import { formatLongDate } from "@/lib/booking/dates";
import { isHoldLive } from "@/lib/booking/hold";
import { getCancellationPolicy } from "@/lib/booking/status";
import type { TripItem } from "@/lib/data/trips";
import { DISPLAY, tone } from "@/lib/design";
import { formatMoneyExact } from "@/lib/format";

function Stars({ value }: { value: number }) {
  return (
    <span aria-label={`${value} out of 5 stars`} className="tracking-wider text-[color:var(--bronze)]">
      {"★".repeat(value)}
      <span className="opacity-30">{"★".repeat(5 - value)}</span>
    </span>
  );
}

function Node({ filled = true }: { filled?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute top-[0.45rem] -left-[1.72rem] size-2.5 rounded-full border border-[color:var(--bronze)] ${
        filled ? "bg-[color:var(--bronze)]" : "bg-[color:var(--surface)]"
      }`}
    />
  );
}

/**
 * One stay in the guest's concierge portal. A server component: all of the rules it shows
 * (cancellation window, hold state, review eligibility) are computed here from the same
 * helpers the Server Actions enforce, so what the guest sees is what the server will allow.
 */
export function TripCard({ trip }: { trip: TripItem }) {
  const { property, status } = trip;
  const holdLive = isHoldLive({ status, holdExpiresAt: trip.holdExpiresAt });
  const policy = getCancellationPolicy({
    status,
    checkIn: trip.checkIn,
    freeCancellationDays: property.freeCancellationDays,
  });

  return (
    <article className={`grid gap-8 border-t py-12 md:grid-cols-[17rem_minmax(0,1fr)] lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-12 ${tone.line}`}>
      <div>
        <div data-clip="scrub" className={`relative aspect-[4/5] overflow-hidden rounded-sm ${tone.wash}`}>
          <SafeImage
            src={property.heroImage}
            alt={`${property.name} in ${property.destination}`}
            sizes="(min-width: 1024px) 20rem, (min-width: 768px) 17rem, 100vw"
            className="object-cover"
          />
        </div>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <StatusBadge status={status} />
          <p className={`font-mono text-xs tracking-[0.18em] ${tone.muted}`}>{trip.reference}</p>
        </div>

        <h3 className={`${DISPLAY} mt-4 text-4xl leading-tight font-medium lg:text-5xl`}>{property.name}</h3>
        <p className={`mt-1 ${tone.muted}`}>
          {property.destination}, {property.country}
        </p>

        <ol className={`relative mt-8 space-y-6 border-l pl-7 ${tone.line}`} aria-label="Itinerary">
          <li className="relative">
            <Node />
            <p className={`text-sm ${tone.muted}`}>Arrive</p>
            <p className={`${DISPLAY} text-2xl`}>{formatLongDate(trip.checkIn)}</p>
            <p className={`text-sm ${tone.muted}`}>
              {trip.guests} {trip.guests === 1 ? "guest" : "guests"}, {trip.nights} {trip.nights === 1 ? "night" : "nights"}
            </p>
          </li>

          {trip.experiences.map((experience) => (
            <li key={experience.id} className="relative">
              <Node filled={false} />
              <p className={`text-sm ${tone.muted}`}>Arranged for your stay</p>
              <p className={`${DISPLAY} text-2xl`}>{experience.title}</p>
              <p className={`text-sm ${tone.muted}`}>
                {experience.guests} {experience.guests === 1 ? "guest" : "guests"}, {formatMoneyExact(experience.totalCents)}
              </p>
            </li>
          ))}

          <li className="relative">
            <Node />
            <p className={`text-sm ${tone.muted}`}>Depart</p>
            <p className={`${DISPLAY} text-2xl`}>{formatLongDate(trip.checkOut)}</p>
          </li>
        </ol>

        {trip.specialRequests ? (
          <p className={`mt-8 max-w-xl text-sm leading-relaxed ${tone.muted}`}>
            <span className="text-[color:var(--ink)]">Your requests: </span>
            {trip.specialRequests}
          </p>
        ) : null}

        <details className={`mt-8 border-y py-4 ${tone.line}`}>
          <summary className="flex cursor-pointer items-baseline justify-between gap-4 text-sm marker:content-none">
            <span className={tone.muted}>Itemised price</span>
            <span className="text-lg font-medium tabular-nums">{formatMoneyExact(trip.quote.totalCents)}</span>
          </summary>
          <div className="mt-4">
            <PriceBreakdown
              nightlyRateCents={property.nightlyRateCents}
              quote={trip.quote}
              experiences={trip.experiences.map((e) => ({ title: e.title, guests: e.guests, totalCents: e.totalCents }))}
            />
          </div>
        </details>

        <div className="mt-8 space-y-5">
          {holdLive ? (
            <div>
              <p className={`text-sm ${tone.muted}`}>Your dates are held for a short time. Confirm to keep them.</p>
              <Link href={`/booking/${trip.reference}`} className={`${buttonVariants({ size: "lg" })} mt-3 h-11 px-6`}>
                Complete your reservation
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/booking/${trip.reference}`}
                className={`${buttonVariants({ variant: "outline", size: "lg" })} h-11 px-5`}
              >
                View reservation
              </Link>
              {status === "COMPLETED" && property.isActive ? (
                <Link href={`/stays/${property.slug}`} className={`${buttonVariants({ variant: "ghost", size: "lg" })} h-11 px-5`}>
                  Book again
                </Link>
              ) : null}
            </div>
          )}

          {status === "CONFIRMED" ? (
            <div className="space-y-3">
              <p className={`text-sm ${tone.muted}`}>
                {policy.canCancel && policy.freeUntil
                  ? `Free cancellation until ${formatLongDate(policy.freeUntil)}.`
                  : (policy.reason ?? "")}
              </p>
              {policy.canCancel ? <CancelStayButton reference={trip.reference} /> : null}
            </div>
          ) : null}

          {status === "CANCELLED" && trip.cancellationReason ? (
            <p className={`text-sm ${tone.muted}`}>{trip.cancellationReason}</p>
          ) : null}

          {status === "COMPLETED" && !trip.review ? (
            <ReviewForm bookingId={trip.id} propertyName={property.name} />
          ) : null}

          {trip.review ? (
            <div className={`border-t pt-5 ${tone.line}`}>
              <p className={`text-sm ${tone.muted}`}>Your review</p>
              <div className="mt-2">
                <Stars value={trip.review.rating} />
              </div>
              {trip.review.title ? <p className={`${DISPLAY} mt-2 text-2xl`}>{trip.review.title}</p> : null}
              <p className={`mt-2 max-w-xl text-sm leading-relaxed ${tone.muted}`}>{trip.review.body}</p>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
