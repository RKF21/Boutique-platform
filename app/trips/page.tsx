import type { Metadata } from "next";
import Link from "next/link";
import { PageMotion } from "@/components/motion/page-motion";
import { FavoriteButton } from "@/components/stays/favorite-button";
import { SafeImage } from "@/components/stays/safe-image";
import { TripCard } from "@/components/trips/trip-card";
import { buttonVariants } from "@/components/ui/button";
import { getTrips } from "@/lib/data/trips";
import { getWishlist } from "@/lib/data/wishlist";
import { DISPLAY, tone } from "@/lib/design";
import { CATEGORY_LABEL, formatMoney } from "@/lib/format";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Your trips", robots: { index: false } };

export default async function TripsPage() {
  const session = await requireUser("/trips");
  const firstName = session.user.name.split(" ")[0];

  const [trips, wishlist] = await Promise.all([getTrips(session.user.id), getWishlist(session.user.id)]);
  const hasAnything = trips.upcoming.length + trips.past.length > 0;

  return (
    <PageMotion>
      <section data-chapter="obsidian" className="px-6 pt-36 pb-16 md:px-12 lg:pt-44">
        <p className="text-[0.7rem] tracking-[0.32em] text-bronze uppercase">Guest concierge</p>
        <h1
          data-split="load"
          className={`${DISPLAY} invisible mt-4 max-w-4xl text-5xl leading-[1.02] font-medium sm:text-7xl lg:text-8xl`}
        >
          Good to see you, {firstName}.
        </h1>
        <p className={`mt-8 text-lg ${tone.muted}`}>
          {trips.upcoming.length} upcoming, {trips.past.length} past, {wishlist.length} saved
        </p>
      </section>

      <section data-chapter="stone" className="min-h-[60svh] px-6 pt-16 pb-32 md:px-12 lg:pt-24">
        <div className="mx-auto max-w-6xl">
          {!hasAnything ? (
            <div className="max-w-md">
              <h2 className={`${DISPLAY} text-4xl font-medium`}>No stays yet</h2>
              <p className={`mt-3 text-sm leading-relaxed ${tone.muted}`}>
                When you book, your itinerary, experiences and booking reference appear here.
              </p>
              <Link href="/stays" className={`${buttonVariants({ size: "lg" })} mt-8 h-11 px-6`}>
                Explore stays
              </Link>
            </div>
          ) : null}

          {trips.upcoming.length > 0 ? (
            <div>
              <h2 data-split="scroll" className={`${DISPLAY} invisible mb-2 text-4xl font-medium lg:text-5xl`}>
                Upcoming
              </h2>
              {trips.upcoming.map((trip) => (
                <TripCard key={trip.id} trip={trip} />
              ))}
            </div>
          ) : null}

          {trips.past.length > 0 ? (
            <div className={trips.upcoming.length > 0 ? "mt-24" : undefined}>
              <h2 data-split="scroll" className={`${DISPLAY} invisible mb-2 text-4xl font-medium lg:text-5xl`}>
                Past stays
              </h2>
              {trips.past.map((trip) => (
                <TripCard key={trip.id} trip={trip} />
              ))}
            </div>
          ) : null}

          <div className={hasAnything ? "mt-24" : "mt-16"}>
            <h2 data-split="scroll" className={`${DISPLAY} invisible text-4xl font-medium lg:text-5xl`}>
              Wishlist
            </h2>

            {wishlist.length === 0 ? (
              <p className={`mt-6 max-w-md text-sm leading-relaxed ${tone.muted}`}>
                Tap the heart on any stay to keep it here.
              </p>
            ) : (
              <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {wishlist.map((stay) => (
                  <li key={stay.id} className="relative">
                    <Link
                      href={`/stays/${stay.slug}`}
                      className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--bronze)]"
                    >
                      <div data-clip="scrub" className={`relative aspect-[4/5] overflow-hidden rounded-sm ${tone.wash}`}>
                        <SafeImage
                          src={stay.heroImage}
                          alt={`${stay.name} in ${stay.destination}`}
                          sizes="(min-width: 1024px) 28vw, (min-width: 640px) 45vw, 100vw"
                          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                        />
                      </div>
                      <h3 className={`${DISPLAY} mt-4 text-2xl leading-tight font-medium`}>{stay.name}</h3>
                      <p className={`mt-1 text-sm ${tone.muted}`}>
                        {CATEGORY_LABEL[stay.category]}, {stay.destination}
                      </p>
                      <p className="mt-2 text-sm">
                        <span className="font-medium">{formatMoney(stay.nightlyRateCents)}</span>
                        <span className={tone.muted}> a night</span>
                      </p>
                    </Link>
                    <FavoriteButton
                      propertyId={stay.id}
                      propertyName={stay.name}
                      initial
                      signedIn
                      refreshOnToggle
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </PageMotion>
  );
}
