/**
 * Run with: npm run db:seed   (tsx prisma/seed.ts)
 *
 * Idempotent: users are upserted by email, content tables are wiped and
 * recreated. Bookings are validated for overlaps in JS BEFORE insertion so a
 * mistake produces a readable error instead of a raw exclusion-constraint failure.
 *
 * Uses its own PrismaClient over DIRECT_URL (session pooler) so a long seed never
 * competes with the app's transaction-pooler connections.
 */
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { BookingStatus, PrismaClient, Role } from "../generated/prisma/client";
import { calculateQuote } from "../lib/pricing";
import { EXPERIENCES, REVIEWS, SEED_GUESTS, STAYS } from "./seed-data";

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
  // Strip libpq-style params that node-postgres interprets differently; set SSL explicitly.
  url.searchParams.delete("sslmode");
  url.searchParams.delete("pgbouncer");

  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: url.toString(),
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    }),
  });
}

const prisma = buildPrisma();

// ---------- dates (calendar dates, UTC midnight) ----------
const now = new Date();
const BASE = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
const day = (offset: number): Date => new Date(BASE + offset * 86_400_000);

// ---------- users ----------
const DEMO_PASSWORD = "Demo-Stay-2026!";
const DEMO_USERS = [
  { email: "guest@solenne.test", name: "Demo Guest", role: Role.GUEST },
  { email: "host@solenne.test", name: "Demo Host", role: Role.HOST_ADMIN },
] as const;

async function seedUsers(): Promise<Map<string, string>> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const ids = new Map<string, string>();

  for (const demo of DEMO_USERS) {
    const user = await prisma.user.upsert({
      where: { email: demo.email },
      update: { role: demo.role, emailVerified: true },
      create: {
        id: randomUUID(),
        name: demo.name,
        email: demo.email,
        emailVerified: true,
        role: demo.role,
      },
    });
    ids.set(demo.email, user.id);

    const credential = await prisma.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
      select: { id: true },
    });
    if (credential) {
      await prisma.account.update({ where: { id: credential.id }, data: { password: passwordHash } });
    } else {
      await prisma.account.create({
        data: {
          id: randomUUID(),
          accountId: user.id,
          providerId: "credential",
          userId: user.id,
          password: passwordHash,
        },
      });
    }
  }
  return ids;
}

async function seedReviewers(): Promise<string[]> {
  const ids: string[] = [];
  for (const guest of SEED_GUESTS) {
    const user = await prisma.user.upsert({
      where: { email: guest.email },
      update: { emailVerified: true },
      create: {
        id: randomUUID(),
        name: guest.name,
        email: guest.email,
        emailVerified: true,
        role: Role.GUEST,
      },
    });
    ids.push(user.id);
  }
  return ids;
}

// ---------- booking plan ----------
type PlannedBooking = {
  stay: string;
  userId: string;
  status: BookingStatus;
  startOffset: number;
  nights: number;
  guests: number;
  experiences?: { slug: string; guests: number }[];
  review?: { rating: number; title: string; body: string };
  cancellationReason?: string;
  specialRequests?: string;
};

const ACTIVE: BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
];

function assertNoOverlap(plan: PlannedBooking[]): void {
  const active = plan.filter((p) => ACTIVE.includes(p.status));
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i]!;
      const b = active[j]!;
      if (a.stay !== b.stay) continue;
      const aEnd = a.startOffset + a.nights;
      const bEnd = b.startOffset + b.nights;
      if (a.startOffset < bEnd && b.startOffset < aEnd) {
        throw new Error(
          `Seed plan overlaps for ${a.stay}: offsets ${a.startOffset}+${a.nights} and ${b.startOffset}+${b.nights}`,
        );
      }
    }
  }
}

function buildPlan(demoGuestId: string, reviewerIds: string[]): PlannedBooking[] {
  const plan: PlannedBooking[] = [];

  // 1) Completed stays with reviews, rotating through the reviewer pool (never the demo guest).
  STAYS.forEach((stay, stayIndex) => {
    (REVIEWS[stay.slug] ?? []).forEach((review, reviewIndex) => {
      plan.push({
        stay: stay.slug,
        userId: reviewerIds[(stayIndex + reviewIndex) % reviewerIds.length]!,
        status: BookingStatus.COMPLETED,
        startOffset: -(45 + reviewIndex * 55 + (stayIndex % 4) * 5),
        nights: 3 + ((stayIndex + reviewIndex) % 3),
        guests: 2,
        review,
      });
    });
  });

  // 2) Demo Guest: a completed stay WITHOUT a review (to test "write a review"),
  //    one in progress, and several upcoming.
  plan.push(
    {
      stay: "casa-sal",
      userId: demoGuestId,
      status: BookingStatus.COMPLETED,
      startOffset: -80,
      nights: 4,
      guests: 2,
      experiences: [{ slug: "architects-walk-comporta", guests: 2 }],
    },
    {
      stay: "maison-verdelle",
      userId: demoGuestId,
      status: BookingStatus.CHECKED_IN,
      startOffset: -2,
      nights: 5,
      guests: 2,
    },
    {
      stay: "casa-tamarindo",
      userId: demoGuestId,
      status: BookingStatus.CONFIRMED,
      startOffset: 9,
      nights: 3,
      guests: 2,
      experiences: [{ slug: "mole-negro-masterclass", guests: 2 }],
      specialRequests: "Late arrival around 22:00, please.",
    },
    {
      stay: "villa-ardesia",
      userId: demoGuestId,
      status: BookingStatus.CONFIRMED,
      startOffset: 30,
      nights: 5,
      guests: 6,
      experiences: [{ slug: "amalfi-sunset-charter", guests: 4 }],
    },
    {
      stay: "hinoki-house",
      userId: demoGuestId,
      status: BookingStatus.CONFIRMED,
      startOffset: 45,
      nights: 4,
      guests: 2,
      experiences: [{ slug: "dawn-tea-ceremony", guests: 2 }],
    },
  );

  // 3) Other guests: pending, future confirmed, cancelled (cancelled bookings do not hold inventory).
  plan.push(
    {
      stay: "villa-ardesia",
      userId: reviewerIds[2]!,
      status: BookingStatus.PENDING,
      startOffset: 12,
      nights: 4,
      guests: 4,
    },
    {
      stay: "maison-verdelle",
      userId: reviewerIds[3]!,
      status: BookingStatus.CONFIRMED,
      startOffset: 21,
      nights: 3,
      guests: 2,
    },
    {
      stay: "kasbah-ouro",
      userId: reviewerIds[4]!,
      status: BookingStatus.PENDING,
      startOffset: 15,
      nights: 3,
      guests: 2,
      experiences: [{ slug: "atlas-hammam-and-stargazing", guests: 2 }],
    },
    {
      stay: "ilha-serena",
      userId: reviewerIds[5]!,
      status: BookingStatus.CONFIRMED,
      startOffset: 60,
      nights: 7,
      guests: 2,
      experiences: [{ slug: "sandbank-dinner", guests: 2 }],
    },
    {
      stay: "hinoki-house",
      userId: reviewerIds[1]!,
      status: BookingStatus.CANCELLED,
      startOffset: 45,
      nights: 4,
      guests: 2,
      cancellationReason: "Change of travel plans",
    },
    {
      stay: "villa-meltemi",
      userId: reviewerIds[6]!,
      status: BookingStatus.CONFIRMED,
      startOffset: 25,
      nights: 6,
      guests: 5,
      experiences: [{ slug: "cycladic-sailing-day", guests: 4 }],
    },
  );

  assertNoOverlap(plan);
  return plan;
}

async function wipeContent(): Promise<void> {
  // Child tables first (FKs are RESTRICT by default).
  await prisma.review.deleteMany();
  await prisma.bookingExperience.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.propertyExperience.deleteMany();
  await prisma.property.deleteMany();
  await prisma.experience.deleteMany();
}

async function main(): Promise<void> {
  const demoIds = await seedUsers();
  const demoGuestId = demoIds.get("guest@solenne.test")!;
  const reviewerIds = await seedReviewers();

  await wipeContent();

  // Stays
  const stayIds = new Map<string, { id: string; nightlyRateCents: number }>();
  for (const stay of STAYS) {
    const created = await prisma.property.create({
      data: {
        slug: stay.slug,
        name: stay.name,
        tagline: stay.tagline,
        description: stay.description,
        category: stay.category,
        destination: stay.destination,
        country: stay.country,
        nightlyRateCents: stay.nightlyRateUsd * 100,
        maxGuests: stay.maxGuests,
        bedrooms: stay.bedrooms,
        bathrooms: stay.bathrooms,
        sizeSqm: stay.sizeSqm,
        architect: stay.architect,
        yearBuilt: stay.yearBuilt,
        amenities: stay.amenities,
        heroImage: stay.hero,
        gallery: stay.gallery,
        freeCancellationDays: stay.freeCancellationDays,
        isActive: true,
        isFeatured: stay.isFeatured,
      },
      select: { id: true, nightlyRateCents: true },
    });
    stayIds.set(stay.slug, created);
  }

  // Experiences and links
  const experienceIds = new Map<string, { id: string; pricePerGuestCents: number }>();
  for (const exp of EXPERIENCES) {
    const created = await prisma.experience.create({
      data: {
        slug: exp.slug,
        title: exp.title,
        summary: exp.summary,
        description: exp.description,
        category: exp.category,
        destination: exp.destination,
        durationMinutes: exp.durationMinutes,
        pricePerGuestCents: exp.pricePerGuestUsd * 100,
        maxGuests: exp.maxGuests,
        image: exp.image,
        isActive: true,
      },
      select: { id: true, pricePerGuestCents: true },
    });
    experienceIds.set(exp.slug, created);

    for (const staySlug of exp.stays) {
      const stay = stayIds.get(staySlug);
      if (!stay) throw new Error(`Experience ${exp.slug} links to unknown stay ${staySlug}`);
      await prisma.propertyExperience.create({
        data: { propertyId: stay.id, experienceId: created.id },
      });
    }
  }

  // Bookings, booking experiences and reviews
  const plan = buildPlan(demoGuestId, reviewerIds);
  let counter = 0;

  for (const item of plan) {
    const stay = stayIds.get(item.stay);
    if (!stay) throw new Error(`Plan references unknown stay ${item.stay}`);

    const lines = (item.experiences ?? []).map((e) => {
      const exp = experienceIds.get(e.slug);
      if (!exp) throw new Error(`Plan references unknown experience ${e.slug}`);
      return { experienceId: exp.id, guests: e.guests, pricePerGuestCents: exp.pricePerGuestCents };
    });

    const quote = calculateQuote({
      nightlyRateCents: stay.nightlyRateCents,
      nights: item.nights,
      experiences: lines.map((l) => ({
        pricePerGuestCents: l.pricePerGuestCents,
        guests: l.guests,
      })),
    });

    const checkIn = day(item.startOffset);
    const checkOut = day(item.startOffset + item.nights);
    counter += 1;

    const booking = await prisma.booking.create({
      data: {
        reference: `SLN-${(240_000 + counter).toString(36).toUpperCase()}`,
        userId: item.userId,
        propertyId: stay.id,
        checkIn,
        checkOut,
        nights: item.nights,
        guests: item.guests,
        status: item.status,
        currency: "USD",
        staySubtotalCents: quote.staySubtotalCents,
        experiencesSubtotalCents: quote.experiencesSubtotalCents,
        serviceFeeCents: quote.serviceFeeCents,
        taxCents: quote.taxCents,
        totalCents: quote.totalCents,
        specialRequests: item.specialRequests ?? null,
        // A PENDING row is a timed hold (booking_pending_has_hold CHECK), so seeded ones get a 36 h window.
        holdExpiresAt:
          item.status === BookingStatus.PENDING ? new Date(Date.now() + 36 * 60 * 60 * 1000) : null,
        cancelledAt: item.status === BookingStatus.CANCELLED ? day(-5) : null,
        cancellationReason:
          item.status === BookingStatus.CANCELLED ? (item.cancellationReason ?? null) : null,
      },
      select: { id: true },
    });

    for (const line of lines) {
      await prisma.bookingExperience.create({
        data: {
          bookingId: booking.id,
          experienceId: line.experienceId,
          guests: line.guests,
          unitPriceCents: line.pricePerGuestCents,
          totalCents: line.pricePerGuestCents * line.guests,
        },
      });
    }

    if (item.review) {
      await prisma.review.create({
        data: {
          userId: item.userId,
          propertyId: stay.id,
          bookingId: booking.id,
          rating: item.review.rating,
          title: item.review.title,
          body: item.review.body,
          createdAt: day(item.startOffset + item.nights + 2),
        },
      });
    }
  }

  // Wishlist for the demo guest
  for (const slug of ["villa-meltemi", "ilha-serena"]) {
    await prisma.favorite.create({
      data: { userId: demoGuestId, propertyId: stayIds.get(slug)!.id },
    });
  }

  console.log(
    `Seeded ${STAYS.length} stays, ${EXPERIENCES.length} experiences, ${plan.length} bookings, ` +
      `${plan.filter((p) => p.review).length} reviews.`,
  );
  console.log("Demo logins: guest@solenne.test and host@solenne.test");
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
