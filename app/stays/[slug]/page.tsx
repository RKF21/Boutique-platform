import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingWidget } from "@/components/booking/booking-widget";
import { PageMotion } from "@/components/motion/page-motion";
import { FavoriteButton } from "@/components/stays/favorite-button";
import { Gallery } from "@/components/stays/gallery";
import { SafeImage } from "@/components/stays/safe-image";
import { getBlockedRanges } from "@/lib/data/availability";
import { getStayBySlug } from "@/lib/data/properties";
import { isFavorite } from "@/lib/data/wishlist";
import { DISPLAY, tone } from "@/lib/design";
import {
  CATEGORY_LABEL,
  EXPERIENCE_LABEL,
  formatDuration,
  formatMoney,
  formatMonthYear,
  formatRating,
  shortName,
} from "@/lib/format";
import { getSession } from "@/lib/session";
import { absoluteUrl, jsonLd, SITE_NAME } from "@/lib/site";
import { parseStaysSearch, type RawSearchParams } from "@/lib/validation/search";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const stay = await getStayBySlug(slug);
  if (!stay) return { title: "Stay not found" };

  const { property } = stay;
  const title = `${property.name}, ${property.destination}`;
  return {
    title,
    description: property.tagline,
    // ?from=&to=&guests= prefill the widget but are the same page, so they share one canonical URL.
    alternates: { canonical: `/stays/${property.slug}` },
    // A page-level openGraph replaces the layout's, so type and siteName are repeated here.
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description: property.tagline,
      images: [{ url: property.heroImage, alt: `${property.name} in ${property.destination}` }],
    },
  };
}

const SCHEMA_TYPE = {
  BOUTIQUE_HOTEL: "Hotel",
  RESORT: "Resort",
  PRIVATE_VILLA: "LodgingBusiness",
} as const;

function Stars({ value }: { value: number }) {
  return (
    <span aria-label={`${value} out of 5 stars`} className="tracking-wider text-[color:var(--bronze)]">
      {"★".repeat(value)}
      <span className="opacity-30">{"★".repeat(5 - value)}</span>
    </span>
  );
}

export default async function StayDetailPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const stay = await getStayBySlug(slug);
  if (!stay) notFound();

  const { property, rating, reviews, experiences } = stay;

  // Availability and the session make this page per-request on purpose: a booking engine
  // must never show yesterday's calendar. ?from=&to=&guests= pre-fills the widget (shareable).
  const [session, blocked, rawSearch] = await Promise.all([
    getSession(),
    getBlockedRanges(property.id),
    searchParams,
  ]);
  const prefill = parseStaysSearch(rawSearch);
  const saved = session ? await isFavorite(session.user.id, property.id) : false;
  const gallery = Array.from(new Set([property.heroImage, ...property.gallery]));

  const specs: { label: string; value: string }[] = [
    { label: "Sleeps", value: `${property.maxGuests} guests` },
    { label: "Bedrooms", value: String(property.bedrooms) },
    { label: "Bathrooms", value: String(property.bathrooms) },
    { label: "Interior", value: `${property.sizeSqm} m²` },
    ...(property.architect ? [{ label: "Architect", value: property.architect }] : []),
    ...(property.yearBuilt ? [{ label: "Built", value: String(property.yearBuilt) }] : []),
  ];

  const maxBar = Math.max(1, ...rating.distribution);

  // schema.org lodging markup so search engines can read the property, not just crawl it.
  const structuredData = {
    "@context": "https://schema.org",
    "@type": SCHEMA_TYPE[property.category],
    name: property.name,
    description: property.tagline,
    url: absoluteUrl(`/stays/${property.slug}`),
    image: gallery,
    address: {
      "@type": "PostalAddress",
      addressLocality: property.destination,
      addressCountry: property.country,
    },
    priceRange: `From ${formatMoney(property.nightlyRateCents)} a night`,
    numberOfRooms: property.bedrooms,
    amenityFeature: property.amenities.map((name) => ({
      "@type": "LocationFeatureSpecification",
      name,
      value: true,
    })),
    ...(rating.count > 0 && rating.avg !== null
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(rating.avg.toFixed(1)),
            reviewCount: rating.count,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };

  return (
    <PageMotion>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />
      {/* Hero: obsidian chapter */}
      <section data-chapter="obsidian" className="relative h-[92svh] min-h-[560px] overflow-hidden">
        <div data-clip="load" className="absolute inset-0">
          <SafeImage
            src={property.heroImage}
            alt={`${property.name} in ${property.destination}`}
            sizes="100vw"
            preload
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
        </div>
        <div className="relative z-10 flex h-full flex-col justify-end px-6 pb-14 text-[#F5F0E8] lg:px-12 lg:pb-20">
          <p className="text-sm text-[#F5F0E8]/80">
            {CATEGORY_LABEL[property.category]} in {property.destination}, {property.country}
          </p>
          <h1
            data-split="load"
            className={`${DISPLAY} invisible mt-4 max-w-4xl text-5xl leading-[1.02] font-medium sm:text-7xl lg:text-8xl`}
          >
            {property.name}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#F5F0E8]/85">{property.tagline}</p>
        </div>
      </section>

      {/* Body: stone chapter */}
      <section data-chapter="stone" className="px-6 py-20 lg:px-12 lg:py-28">
        <div className="grid gap-16 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-20">
          <div className="min-w-0 space-y-24">
            <div>
              <h2 data-split="scroll" className={`${DISPLAY} invisible text-4xl font-medium lg:text-5xl`}>
                About the house
              </h2>
              <div className={`mt-8 max-w-2xl space-y-5 text-lg leading-relaxed ${tone.muted}`}>
                {property.description.split("\n\n").map((para) => (
                  <p key={para.slice(0, 32)}>{para}</p>
                ))}
              </div>

              <dl className={`mt-12 grid grid-cols-2 gap-x-8 gap-y-6 border-t pt-8 sm:grid-cols-3 ${tone.line}`}>
                {specs.map((spec) => (
                  <div key={spec.label}>
                    <dt className={`text-sm ${tone.muted}`}>{spec.label}</dt>
                    <dd className={`${DISPLAY} mt-1 text-2xl`}>{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div>
              <h2 data-split="scroll" className={`${DISPLAY} invisible text-4xl font-medium lg:text-5xl`}>
                Gallery
              </h2>
              <div className="mt-8">
                <Gallery name={property.name} images={gallery} />
              </div>
            </div>

            <div>
              <h2 data-split="scroll" className={`${DISPLAY} invisible text-4xl font-medium lg:text-5xl`}>
                What the stay includes
              </h2>
              <ul className={`mt-8 grid gap-x-10 sm:grid-cols-2 ${tone.muted}`}>
                {property.amenities.map((amenity) => (
                  <li key={amenity} className={`border-b py-4 text-lg ${tone.line}`}>
                    {amenity}
                  </li>
                ))}
              </ul>
            </div>

            {experiences.length > 0 && (
              <div>
                <h2 data-split="scroll" className={`${DISPLAY} invisible text-4xl font-medium lg:text-5xl`}>
                  Experiences you can add
                </h2>
                <p className={`mt-4 max-w-xl ${tone.muted}`}>
                  Arranged by the house team and priced per guest.
                </p>
                <ul className="mt-10 grid gap-10 sm:grid-cols-2">
                  {experiences.map((exp) => (
                    <li key={exp.id}>
                      <div className="relative aspect-[4/3] overflow-hidden rounded-sm">
                        <div data-parallax className="absolute inset-x-0 -inset-y-[8%]">
                          <SafeImage
                            src={exp.image}
                            alt={exp.title}
                            sizes="(min-width: 1024px) 28vw, (min-width: 640px) 45vw, 100vw"
                            className="object-cover"
                          />
                        </div>
                      </div>
                      <p className={`mt-4 text-sm ${tone.muted}`}>{EXPERIENCE_LABEL[exp.category]}</p>
                      <h3 className={`${DISPLAY} mt-1 text-2xl leading-snug font-medium`}>{exp.title}</h3>
                      <p className={`mt-2 ${tone.muted}`}>{exp.summary}</p>
                      <p className="mt-3 text-sm">
                        {formatMoney(exp.pricePerGuestCents)} per guest
                        <span className={tone.muted}>, {formatDuration(exp.durationMinutes)}</span>
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h2 data-split="scroll" className={`${DISPLAY} invisible text-4xl font-medium lg:text-5xl`}>
                Guest reviews
              </h2>

              {rating.count === 0 ? (
                <p className={`mt-6 ${tone.muted}`}>
                  No reviews yet. Reviews appear here after guests complete a stay.
                </p>
              ) : (
                <>
                  <div className="mt-8 flex flex-wrap items-center gap-x-12 gap-y-6">
                    <div>
                      <p className={`${DISPLAY} text-6xl`}>{formatRating(rating.avg)}</p>
                      <p className={`mt-1 text-sm ${tone.muted}`}>
                        from {rating.count} verified {rating.count === 1 ? "stay" : "stays"}
                      </p>
                    </div>
                    <ul className="min-w-56 flex-1 space-y-2" aria-label="Rating distribution">
                      {[5, 4, 3, 2, 1].map((stars) => {
                        const count = rating.distribution[stars - 1] ?? 0;
                        return (
                          <li key={stars} className="flex items-center gap-3 text-sm">
                            <span className="w-14">{stars} stars</span>
                            <span className={`h-1.5 flex-1 overflow-hidden rounded-full ${tone.wash}`}>
                              <span
                                className="block h-full rounded-full bg-[color:var(--bronze)]"
                                style={{ width: `${(count / maxBar) * 100}%` }}
                              />
                            </span>
                            <span className={`w-5 text-right ${tone.muted}`}>{count}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <ul className="mt-12 space-y-10">
                    {reviews.map((review) => (
                      <li key={review.id} className={`border-t pt-8 ${tone.line}`}>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          <Stars value={review.rating} />
                          <p className={`text-sm ${tone.muted}`}>
                            {shortName(review.authorName)}, {formatMonthYear(review.createdAt)}
                          </p>
                        </div>
                        {review.title && (
                          <h3 className={`${DISPLAY} mt-3 text-2xl font-medium`}>{review.title}</h3>
                        )}
                        <p className={`mt-2 max-w-2xl leading-relaxed ${tone.muted}`}>{review.body}</p>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>

          <aside
            data-lenis-prevent
            className="p-1 lg:sticky lg:top-28 lg:max-h-[calc(100svh-8rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain"
          >
            <BookingWidget
              property={{
                id: property.id,
                slug: property.slug,
                nightlyRateCents: property.nightlyRateCents,
                maxGuests: property.maxGuests,
                freeCancellationDays: property.freeCancellationDays,
              }}
              experiences={experiences.map((e) => ({
                id: e.id,
                title: e.title,
                pricePerGuestCents: e.pricePerGuestCents,
                maxGuests: e.maxGuests,
                durationMinutes: e.durationMinutes,
              }))}
              blocked={blocked}
              signedIn={Boolean(session)}
              initial={{ from: prefill.from, to: prefill.to, guests: prefill.guests }}
              ratingLabel={rating.count > 0 ? `${formatRating(rating.avg)} (${rating.count})` : null}
            />
            <div className="mt-6 flex justify-center">
              <FavoriteButton
                variant="inline"
                propertyId={property.id}
                propertyName={property.name}
                initial={saved}
                signedIn={Boolean(session)}
              />
            </div>
            <Link
              href="/stays"
              className={`mt-6 block text-center text-sm underline underline-offset-4 ${tone.muted}`}
            >
              Back to all stays
            </Link>
          </aside>
        </div>
      </section>
    </PageMotion>
  );
}
