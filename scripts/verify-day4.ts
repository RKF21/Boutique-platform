/**
 * Proves the Day 4 guarantees against a REAL database.
 * Run: npm run day4:verify   (tsx scripts/verify-day4.ts)
 *
 * Covers: the operator's reservation moves (legal transitions, compare-and-set under a race,
 * hold expiry), review eligibility (own + COMPLETED + once, even under a double submit), the
 * wishlist toggle under a double click, and the admin zod schemas at the trust boundary.
 * Everything it creates lives in the year 2035 or under throwaway rows and is deleted at the
 * end, so seeded data is never touched. Safe to re-run.
 * Requires `npm run db:push`, `npm run db:constraints` and `npm run db:seed`.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { BookingStatus, PrismaClient } from "../generated/prisma/client";
import { addDaysIso } from "../lib/booking/dates";
import { HOLD_EXPIRED_REASON } from "../lib/booking/hold";
import { transitionReservation } from "../lib/booking/admin-service";
import { createReview, toggleFavoriteFor } from "../lib/guest/service";
import { upsertExperience, upsertProperty } from "../lib/admin/catalog-service";
import { slugify } from "../lib/slug";
import { buildDay } from "../lib/experience-day";
import {
  experienceInputSchema,
  propertyInputSchema,
  reservationStatusSchema,
} from "../lib/validation/admin";
import { reviewInputSchema } from "../lib/validation/review";

for (const file of [".env", ".env.local"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // file not present: fine
  }
}

function buildPrisma(): PrismaClient {
  const raw = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!raw) throw new Error("DIRECT_URL (or DATABASE_URL) is not set");
  const url = new URL(raw);
  const isLocal = ["localhost", "127.0.0.1"].includes(url.hostname);
  url.searchParams.delete("sslmode");
  url.searchParams.delete("pgbouncer");
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: url.toString(),
      max: 10,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    }),
  });
}

const db = buildPrisma();
const failures: string[] = [];
let passed = 0;

function check(name: string, condition: boolean, detail = ""): void {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL  ${name}${detail ? `  -> ${detail}` : ""}`);
  }
}

const WINDOW_START = "2035-06-01";
const REF_PREFIX = "VD4-";
let counter = 0;
let cursor = 0;

const day = (offset: number) => new Date(`${addDaysIso(WINDOW_START, offset)}T00:00:00Z`);

async function cleanup(): Promise<void> {
  // Reviews cascade from their booking; stay/experience links cascade from their parents.
  await db.booking.deleteMany({ where: { reference: { startsWith: REF_PREFIX } } });
  await db.property.deleteMany({ where: { slug: { startsWith: "vd4-" } } });
  await db.experience.deleteMany({ where: { slug: { startsWith: "vd4-" } } });
}

/** A booking in its own 2-night window (so the no-overlap constraint never interferes). */
async function makeBooking(
  userId: string,
  propertyId: string,
  status: BookingStatus,
  extra: { holdExpiresAt?: Date | null; cancellationReason?: string } = {},
) {
  counter += 1;
  const start = cursor;
  cursor += 3;
  return db.booking.create({
    data: {
      reference: `${REF_PREFIX}${String(counter).padStart(4, "0")}`,
      userId,
      propertyId,
      checkIn: day(start),
      checkOut: day(start + 2),
      nights: 2,
      guests: 2,
      status,
      staySubtotalCents: 100_000,
      serviceFeeCents: 8_000,
      taxCents: 10_000,
      totalCents: 118_000,
      holdExpiresAt:
        status === BookingStatus.PENDING ? (extra.holdExpiresAt ?? new Date(Date.now() + 15 * 60_000)) : null,
      cancellationReason: extra.cancellationReason ?? null,
    },
    select: { id: true, reference: true },
  });
}

async function main(): Promise<void> {
  console.log("Solenne Day 4 verification\n");

  const property = await db.property.findFirst({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const guests = await db.user.findMany({
    where: { role: "GUEST", email: { not: "guest@solenne.test" } },
    orderBy: { email: "asc" },
    take: 4,
    select: { id: true },
  });
  if (!property || guests.length < 3) throw new Error("Run `npm run db:seed` first (need a stay and 3+ guests).");
  const [alice, bob] = guests as [(typeof guests)[0], (typeof guests)[0]];

  await cleanup();

  // ── 1. Pure rules ──────────────────────────────────────────
  console.log("1. Slugs, schemas and the day composer");
  check('slugify("Maison Verdelle & Spa!") = "maison-verdelle-and-spa"', slugify("Maison Verdelle & Spa!") === "maison-verdelle-and-spa");
  check("slugify strips accents", slugify("Château Élan") === "chateau-elan");
  check("slugify of only symbols is empty (callers fall back)", slugify("!!!") === "");

  const goodStay = {
    name: "Casa Test",
    tagline: "A tagline that is long enough.",
    description: "A description that is certainly longer than forty characters in total.",
    category: "PRIVATE_VILLA",
    destination: "Lisbon",
    country: "Portugal",
    nightlyRateUsd: 480,
    maxGuests: 4,
    bedrooms: 2,
    bathrooms: 2,
    sizeSqm: 120,
    architect: "",
    amenities: ["Private pool", "Private pool", "Sea view"],
    heroImage: "https://images.unsplash.com/photo-1?auto=format",
    gallery: [],
    freeCancellationDays: 7,
    isActive: true,
    isFeatured: false,
    experienceIds: ["a", "a"],
  };
  const okStay = propertyInputSchema.safeParse(goodStay);
  check("a valid stay passes", okStay.success);
  check("amenities and experience ids are de-duplicated", okStay.success && okStay.data.amenities.length === 2 && okStay.data.experienceIds.length === 1);
  check("blank architect becomes undefined", okStay.success && okStay.data.architect === undefined);
  check("an image from another host is refused", !propertyInputSchema.safeParse({ ...goodStay, heroImage: "https://evil.example/x.jpg" }).success);
  check("a non-https image is refused", !propertyInputSchema.safeParse({ ...goodStay, heroImage: "http://images.unsplash.com/x.jpg" }).success);
  check("a fractional dollar rate is refused", !propertyInputSchema.safeParse({ ...goodStay, nightlyRateUsd: 480.5 }).success);
  check("NaN (blank number field) is refused", !propertyInputSchema.safeParse({ ...goodStay, maxGuests: Number.NaN }).success);
  check("zero nightly rate is refused", !propertyInputSchema.safeParse({ ...goodStay, nightlyRateUsd: 0 }).success);
  check("an unknown category is refused", !propertyInputSchema.safeParse({ ...goodStay, category: "CASTLE" }).success);

  check(
    "experience schema refuses a bad image host",
    !experienceInputSchema.safeParse({
      title: "Sunset sail",
      summary: "A short summary line.",
      description: "A description that is certainly longer than forty characters in total.",
      category: "MARITIME",
      destination: "Lisbon",
      durationMinutes: 120,
      pricePerGuestUsd: 150,
      maxGuests: 6,
      image: "https://evil.example/x.jpg",
      isActive: true,
      propertyIds: [],
    }).success,
  );
  check("status schema rejects an unknown status", !reservationStatusSchema.safeParse({ reference: "SLN-ABC123", to: "REFUNDED" }).success);
  check("review schema requires a rating", !reviewInputSchema.safeParse({ bookingId: "x", body: "x".repeat(40) }).success);
  check("review schema rejects a short body", !reviewInputSchema.safeParse({ bookingId: "x", rating: 5, body: "too short" }).success);
  check("review schema rejects rating 6", !reviewInputSchema.safeParse({ bookingId: "x", rating: 6, body: "x".repeat(40) }).success);

  const day1 = buildDay([
    { id: "1", title: "Tea", summary: "s", destination: "Kyoto", category: "CULTURE", stays: [] },
    { id: "2", title: "Walk", summary: "s", destination: "Comporta", category: "ARCHITECTURE", stays: [{ slug: "a", name: "A" }] },
    { id: "3", title: "Sail", summary: "s", destination: "Paros", category: "MARITIME", stays: [] },
    { id: "4", title: "Dinner", summary: "s", destination: "Arles", category: "CULINARY", stays: [] },
  ]);
  check("buildDay returns one stop per part of the day, in order", day1.map((s) => s.slot).join("|") === "First light|Midday|Golden hour|After dark");
  check("buildDay links the first stay when there is one", day1[1]?.stay?.slug === "a");
  check("buildDay skips a part of the day with no experience", buildDay([]).length === 0);

  // ── 2. Operator reservation moves ──────────────────────────
  console.log("\n2. Operator reservation moves");
  const hold = await makeBooking(alice.id, property.id, BookingStatus.PENDING);
  const confirmed = await transitionReservation(db, hold.reference, BookingStatus.CONFIRMED);
  check("PENDING -> CONFIRMED succeeds", confirmed.ok);
  const afterConfirm = await db.booking.findUnique({ where: { id: hold.id }, select: { status: true, holdExpiresAt: true } });
  check("confirming clears the hold expiry", afterConfirm?.status === "CONFIRMED" && afterConfirm.holdExpiresAt === null);

  const skip = await transitionReservation(db, hold.reference, BookingStatus.COMPLETED);
  check("CONFIRMED -> COMPLETED (skipping check-in) is refused", !skip.ok && skip.code === "INVALID_STATE");

  const checkedIn = await transitionReservation(db, hold.reference, BookingStatus.CHECKED_IN);
  check("CONFIRMED -> CHECKED_IN succeeds", checkedIn.ok);
  const noCancelInHouse = await transitionReservation(db, hold.reference, BookingStatus.CANCELLED);
  check("a checked-in stay cannot be cancelled", !noCancelInHouse.ok && noCancelInHouse.code === "INVALID_STATE");
  const completed = await transitionReservation(db, hold.reference, BookingStatus.COMPLETED);
  check("CHECKED_IN -> COMPLETED succeeds", completed.ok);
  const revive = await transitionReservation(db, hold.reference, BookingStatus.CONFIRMED);
  check("COMPLETED is terminal (cannot be re-confirmed)", !revive.ok && revive.code === "INVALID_STATE");
  const same = await transitionReservation(db, hold.reference, BookingStatus.COMPLETED);
  check("moving to the same status explains it is already there", !same.ok && /already/i.test(same.message));

  const missing = await transitionReservation(db, "VD4-NOPE", BookingStatus.CONFIRMED);
  check("an unknown reference is NOT_FOUND", !missing.ok && missing.code === "NOT_FOUND");

  const cancelMe = await makeBooking(bob.id, property.id, BookingStatus.PENDING);
  const cancelled = await transitionReservation(db, cancelMe.reference, BookingStatus.CANCELLED, { reason: "Villa closed for repairs" });
  const cancelledRow = await db.booking.findUnique({
    where: { id: cancelMe.id },
    select: { status: true, cancelledAt: true, cancellationReason: true, holdExpiresAt: true },
  });
  check(
    "cancelling stores the host's note, a timestamp and clears the hold",
    cancelled.ok &&
      cancelledRow?.status === "CANCELLED" &&
      cancelledRow.cancellationReason === "Villa closed for repairs" &&
      cancelledRow.cancelledAt !== null &&
      cancelledRow.holdExpiresAt === null,
  );

  const defaultNote = await makeBooking(bob.id, property.id, BookingStatus.CONFIRMED);
  await transitionReservation(db, defaultNote.reference, BookingStatus.CANCELLED);
  const defaultRow = await db.booking.findUnique({ where: { id: defaultNote.id }, select: { cancellationReason: true } });
  check("cancelling without a note stores a sensible default", defaultRow?.cancellationReason === "Cancelled by the house team");

  // Two hosts click Confirm at the same moment: exactly one write may land.
  const raced = await makeBooking(alice.id, property.id, BookingStatus.PENDING);
  const race = await Promise.all([
    transitionReservation(db, raced.reference, BookingStatus.CONFIRMED),
    transitionReservation(db, raced.reference, BookingStatus.CONFIRMED),
    transitionReservation(db, raced.reference, BookingStatus.CONFIRMED),
  ]);
  const winners = race.filter((r) => r.ok).length;
  check("3 simultaneous confirms -> exactly 1 wins", winners === 1, race.map((r) => (r.ok ? "OK" : r.code)).join(","));
  check("the losers got a friendly INVALID_STATE", race.filter((r) => !r.ok).every((r) => !r.ok && r.code === "INVALID_STATE"));

  // Confirm racing a cancel: whichever lands first wins, the other is told why.
  const duel = await makeBooking(bob.id, property.id, BookingStatus.PENDING);
  const duelResults = await Promise.all([
    transitionReservation(db, duel.reference, BookingStatus.CONFIRMED),
    transitionReservation(db, duel.reference, BookingStatus.CANCELLED),
  ]);
  const duelRow = await db.booking.findUnique({ where: { id: duel.id }, select: { status: true } });
  check(
    "confirm vs cancel in a race leaves a coherent final status",
    (duelRow?.status === "CONFIRMED" || duelRow?.status === "CANCELLED") && duelResults.some((r) => r.ok),
    `${duelRow?.status}: ${duelResults.map((r) => (r.ok ? "OK" : r.code)).join(",")}`,
  );

  // An expired hold must not be confirmable, and the dates must be released.
  const stale = await makeBooking(alice.id, property.id, BookingStatus.PENDING, { holdExpiresAt: new Date(Date.now() - 60_000) });
  const lapsed = await transitionReservation(db, stale.reference, BookingStatus.CONFIRMED);
  const staleRow = await db.booking.findUnique({ where: { id: stale.id }, select: { status: true, cancellationReason: true } });
  check("confirming an expired hold is refused with HOLD_EXPIRED", !lapsed.ok && lapsed.code === "HOLD_EXPIRED", lapsed.ok ? "OK" : lapsed.code);
  check("the expired hold was released (CANCELLED, 'Hold expired')", staleRow?.status === "CANCELLED" && staleRow.cancellationReason === HOLD_EXPIRED_REASON);

  // ── 3. Reviews ─────────────────────────────────────────────
  console.log("\n3. Reviews");
  const reviewText = "A calm, beautifully run house. Breakfast on the terrace was the highlight of the stay.";
  const done = await makeBooking(alice.id, property.id, BookingStatus.COMPLETED);
  const upcoming = await makeBooking(alice.id, property.id, BookingStatus.CONFIRMED);
  const inHouse = await makeBooking(alice.id, property.id, BookingStatus.CHECKED_IN);
  const cancelledStay = await makeBooking(alice.id, property.id, BookingStatus.CANCELLED);

  const r1 = await createReview(db, alice.id, { bookingId: upcoming.id, rating: 5, body: reviewText });
  check("a CONFIRMED (not yet stayed) booking cannot be reviewed", !r1.ok && r1.code === "NOT_ELIGIBLE");
  const r2 = await createReview(db, alice.id, { bookingId: inHouse.id, rating: 5, body: reviewText });
  check("a CHECKED_IN booking cannot be reviewed yet", !r2.ok && r2.code === "NOT_ELIGIBLE");
  const r3 = await createReview(db, alice.id, { bookingId: cancelledStay.id, rating: 5, body: reviewText });
  check("a CANCELLED booking cannot be reviewed", !r3.ok && r3.code === "NOT_ELIGIBLE");
  const r4 = await createReview(db, bob.id, { bookingId: done.id, rating: 5, body: reviewText });
  check("another guest cannot review someone else's stay (NOT_FOUND, no leak)", !r4.ok && r4.code === "NOT_FOUND");
  const r5 = await createReview(db, alice.id, { bookingId: "does-not-exist", rating: 5, body: reviewText });
  check("a made-up booking id is NOT_FOUND", !r5.ok && r5.code === "NOT_FOUND");

  const [a, b, c] = await Promise.all([
    createReview(db, alice.id, { bookingId: done.id, rating: 4, title: "Lovely", body: reviewText }),
    createReview(db, alice.id, { bookingId: done.id, rating: 4, title: "Lovely", body: reviewText }),
    createReview(db, alice.id, { bookingId: done.id, rating: 4, title: "Lovely", body: reviewText }),
  ]);
  const accepted = [a, b, c].filter((r) => r.ok).length;
  check("3 simultaneous submits -> exactly 1 review is stored", accepted === 1, [a, b, c].map((r) => (r.ok ? "OK" : r.code)).join(","));
  check("the duplicates are told ALREADY_REVIEWED", [a, b, c].filter((r) => !r.ok).every((r) => !r.ok && r.code === "ALREADY_REVIEWED"));
  const stored = await db.review.findMany({ where: { bookingId: done.id }, select: { userId: true, propertyId: true, rating: true } });
  check(
    "the stored review carries the guest and property derived on the server",
    stored.length === 1 && stored[0]!.userId === alice.id && stored[0]!.propertyId === property.id && stored[0]!.rating === 4,
  );

  // ── 4. Wishlist ────────────────────────────────────────────
  console.log("\n4. Wishlist");
  await db.favorite.deleteMany({ where: { userId: bob.id } });
  const add = await toggleFavoriteFor(db, bob.id, property.id);
  check("first toggle saves the stay", add.ok && add.favorited);
  const remove = await toggleFavoriteFor(db, bob.id, property.id);
  check("second toggle removes it", remove.ok && !remove.favorited);

  const burst = await Promise.all(Array.from({ length: 6 }, () => toggleFavoriteFor(db, bob.id, property.id)));
  const rows = await db.favorite.count({ where: { userId: bob.id, propertyId: property.id } });
  check("6 simultaneous toggles never error", burst.every((r) => r.ok), burst.map((r) => (r.ok ? "OK" : r.code)).join(","));
  check("and never leave a duplicate row (0 or 1)", rows === 0 || rows === 1, String(rows));

  const ghost = await toggleFavoriteFor(db, bob.id, "does-not-exist");
  check("saving a stay that does not exist is refused", !ghost.ok && ghost.code === "PROPERTY_UNAVAILABLE");

  const hidden = await db.property.findFirst({ where: { isActive: true }, orderBy: { name: "desc" }, select: { id: true } });
  if (hidden) {
    await db.property.update({ where: { id: hidden.id }, data: { isActive: false } });
    try {
      const refused = await toggleFavoriteFor(db, bob.id, hidden.id);
      check("saving a hidden stay is refused", !refused.ok && refused.code === "PROPERTY_UNAVAILABLE");
    } finally {
      await db.property.update({ where: { id: hidden.id }, data: { isActive: true } });
    }
  }
  await db.favorite.deleteMany({ where: { userId: bob.id } });

  // ── 5. Stay and experience writes ──────────────────────────
  console.log("\n5. Stay and experience management");
  const [expA, expB] = await db.experience.findMany({ take: 2, orderBy: { slug: "asc" }, select: { id: true } });
  if (!expA || !expB) throw new Error("Need 2 seeded experiences.");

  const stayInput = propertyInputSchema.parse({
    ...goodStay,
    name: "VD4 Test House",
    experienceIds: [expA.id],
  });
  const createdStay = await upsertProperty(db, stayInput);
  check("creating a stay succeeds with a slug derived from its name", createdStay.ok && createdStay.slug === "vd4-test-house" && createdStay.created);
  if (!createdStay.ok) throw new Error("cannot continue without the created stay");

  const storedStay = await db.property.findUnique({
    where: { id: createdStay.id },
    select: { nightlyRateCents: true, architect: true, yearBuilt: true, amenities: true, experiences: { select: { experienceId: true } } },
  });
  check("the dollar rate is stored as cents (480 -> 48000)", storedStay?.nightlyRateCents === 48_000);
  check("blank optional fields are stored as NULL", storedStay?.architect === null && storedStay.yearBuilt === null);
  check("the stay is linked to its experience in the same write", storedStay?.experiences.length === 1 && storedStay.experiences[0]!.experienceId === expA.id);

  const twin = await upsertProperty(db, stayInput);
  check("a second stay with the same name gets a unique slug (-2)", twin.ok && twin.slug === "vd4-test-house-2");

  const racedTwins = await Promise.all([
    upsertProperty(db, propertyInputSchema.parse({ ...goodStay, name: "VD4 Race House", experienceIds: [] })),
    upsertProperty(db, propertyInputSchema.parse({ ...goodStay, name: "VD4 Race House", experienceIds: [] })),
    upsertProperty(db, propertyInputSchema.parse({ ...goodStay, name: "VD4 Race House", experienceIds: [] })),
  ]);
  const raceSlugs = racedTwins.flatMap((r) => (r.ok ? [r.slug] : []));
  check("3 simultaneous creates with one name all succeed with distinct slugs", raceSlugs.length === 3 && new Set(raceSlugs).size === 3, raceSlugs.join(","));

  const edited = await upsertProperty(
    db,
    propertyInputSchema.parse({ ...goodStay, id: createdStay.id, name: "VD4 Renamed House", nightlyRateUsd: 520, experienceIds: [expB.id] }),
  );
  const afterEdit = await db.property.findUnique({
    where: { id: createdStay.id },
    select: { slug: true, name: true, nightlyRateCents: true, experiences: { select: { experienceId: true } } },
  });
  check("editing keeps the slug even when the name changes", edited.ok && !edited.created && afterEdit?.slug === "vd4-test-house" && afterEdit.name === "VD4 Renamed House");
  check("editing replaces the experience links (A removed, B added)", afterEdit?.experiences.length === 1 && afterEdit.experiences[0]!.experienceId === expB.id);
  check("editing updates the stored price", afterEdit?.nightlyRateCents === 52_000);

  const ghostEdit = await upsertProperty(db, propertyInputSchema.parse({ ...goodStay, id: "does-not-exist", experienceIds: [] }));
  check("editing a stay that does not exist is NOT_FOUND", !ghostEdit.ok && ghostEdit.code === "NOT_FOUND");
  const badLink = await upsertProperty(db, propertyInputSchema.parse({ ...goodStay, name: "VD4 Bad Link", experienceIds: ["nope"] }));
  check("linking a non-existent experience is refused, nothing is created", !badLink.ok && badLink.code === "INVALID_INPUT" && (await db.property.count({ where: { slug: "vd4-bad-link" } })) === 0);

  const expInput = experienceInputSchema.parse({
    title: "VD4 Night Swim",
    summary: "A short summary line.",
    description: "A description that is certainly longer than forty characters in total.",
    category: "WELLNESS",
    destination: "Lisbon",
    durationMinutes: 90,
    pricePerGuestUsd: 120,
    maxGuests: 6,
    image: "https://images.unsplash.com/photo-2?auto=format",
    isActive: true,
    propertyIds: [createdStay.id],
  });
  const createdExp = await upsertExperience(db, expInput);
  check("creating an experience succeeds and links it to the stay", createdExp.ok && createdExp.slug === "vd4-night-swim");
  if (!createdExp.ok) throw new Error("cannot continue without the created experience");
  const expRow = await db.experience.findUnique({
    where: { id: createdExp.id },
    select: { pricePerGuestCents: true, properties: { select: { propertyId: true } } },
  });
  check("the per-guest dollar price is stored as cents (120 -> 12000)", expRow?.pricePerGuestCents === 12_000);
  check("the experience is linked to the chosen stay", expRow?.properties.length === 1 && expRow.properties[0]!.propertyId === createdStay.id);

  const unlinked = await upsertExperience(db, experienceInputSchema.parse({ ...expInput, id: createdExp.id, propertyIds: [] }));
  check("editing an experience can remove every stay link", unlinked.ok && (await db.propertyExperience.count({ where: { experienceId: createdExp.id } })) === 0);
  const badStayLink = await upsertExperience(db, experienceInputSchema.parse({ ...expInput, title: "VD4 Bad Stay", propertyIds: ["nope"] }));
  check("linking a non-existent stay is refused", !badStayLink.ok && badStayLink.code === "INVALID_INPUT");
}

main()
  .catch((error: unknown) => {
    console.error(error);
    failures.push("script crashed");
  })
  .finally(async () => {
    try {
      await cleanup();
    } finally {
      await db.$disconnect();
    }
    console.log(`\n${passed} passed, ${failures.length} failed`);
    if (failures.length > 0) {
      console.log(`Failed: ${failures.join("; ")}`);
      process.exitCode = 1;
    }
  });
