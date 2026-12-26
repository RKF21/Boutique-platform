/**
 * Proves the booking engine's guarantees against a REAL database.
 * Run: npm run booking:verify   (tsx scripts/verify-booking.ts)
 *
 * It fires concurrent reservations at the same dates, checks the server-side price,
 * hold expiry, confirmation and cancellation rules, then deletes everything it created
 * (all of its bookings are in the year 2035, so seeded data is never touched).
 * Safe to re-run. Requires `npm run db:push`, `npm run db:constraints` and `npm run db:seed`.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { BookingStatus, PrismaClient } from "../generated/prisma/client";
import { calculateQuote } from "../lib/pricing";
import { addDaysIso } from "../lib/booking/dates";
import { HOLD_EXPIRED_REASON, MAX_ACTIVE_HOLDS_PER_USER } from "../lib/booking/hold";
import {
  cancelReservation,
  confirmReservation,
  reserveStay,
  type ReserveResult,
} from "../lib/booking/service";
import { canTransition, getCancellationPolicy } from "../lib/booking/status";
import { bookingInputSchema, type BookingInput } from "../lib/validation/booking";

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
      max: 12,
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

const WINDOW_START = "2035-03-01";
const day = (offset: number) => addDaysIso(WINDOW_START, offset);

async function cleanup(): Promise<void> {
  await db.booking.deleteMany({ where: { checkIn: { gte: new Date("2035-01-01T00:00:00Z") } } });
}

/** Frees every test hold so each section starts with a clean per-guest hold count. */
async function releaseHolds(): Promise<void> {
  await db.booking.updateMany({
    where: { status: BookingStatus.PENDING, checkIn: { gte: new Date("2035-01-01T00:00:00Z") } },
    data: { status: BookingStatus.CANCELLED, holdExpiresAt: null, cancelledAt: new Date(), cancellationReason: "test reset" },
  });
}

function input(propertyId: string, from: string, to: string, extra: Partial<BookingInput> = {}): BookingInput {
  return { propertyId, checkIn: from, checkOut: to, guests: 2, experiences: [], ...extra };
}

const codeOf = (r: ReserveResult) => (r.ok ? "OK" : r.code);

async function main(): Promise<void> {
  console.log("Solenne booking engine verification\n");

  const property = await db.property.findFirst({
    where: { isActive: true, maxGuests: { gte: 2 } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, nightlyRateCents: true, maxGuests: true, freeCancellationDays: true },
  });
  const guests = await db.user.findMany({
    where: { role: "GUEST" },
    orderBy: { email: "asc" },
    take: 10,
    select: { id: true, email: true },
  });
  if (!property || guests.length < 4) throw new Error("Run `npm run db:seed` first (need a stay and 4+ guests).");
  console.log(`Using ${property.name} and ${guests.length} guest accounts.\n`);

  await cleanup();
  const [alice, bob, carol, dave] = guests as [(typeof guests)[0], (typeof guests)[0], (typeof guests)[0], (typeof guests)[0]];

  // ── 1. Concurrency ─────────────────────────────────────────
  console.log("1. Concurrent requests for the same dates");
  const racers = guests.slice(0, Math.min(guests.length, 8));
  const race = await Promise.all(
    racers.map((g) => reserveStay(db, g.id, input(property.id, day(0), day(3)))),
  );
  const winners = race.filter((r) => r.ok);
  const losers = race.filter((r) => !r.ok);
  check(`${racers.length} simultaneous requests -> exactly 1 reservation`, winners.length === 1, race.map(codeOf).join(","));
  check("every loser got a friendly DATES_TAKEN (no thrown error)", losers.every((r) => !r.ok && r.code === "DATES_TAKEN"), race.map(codeOf).join(","));
  const live = await db.booking.count({
    where: { propertyId: property.id, checkIn: new Date(`${day(0)}T00:00:00Z`), status: { in: ["PENDING", "CONFIRMED"] } },
  });
  check("database holds exactly 1 live row for those dates", live === 1, String(live));

  // ── 2. Overlaps vs back-to-back ────────────────────────────
  console.log("\n2. Overlap rules");
  const overlap = await reserveStay(db, bob.id, input(property.id, day(2), day(5)));
  check("overlapping by one night is refused", !overlap.ok && overlap.code === "DATES_TAKEN", codeOf(overlap));
  const inside = await reserveStay(db, bob.id, input(property.id, day(1), day(2)));
  check("a stay inside an existing stay is refused", !inside.ok && inside.code === "DATES_TAKEN", codeOf(inside));
  const backToBack = await reserveStay(db, bob.id, input(property.id, day(3), day(5)));
  check("check-in on the previous check-out day is allowed", backToBack.ok, codeOf(backToBack));
  const before = await reserveStay(db, bob.id, input(property.id, day(-2), day(0)));
  check("check-out on the next check-in day is allowed", before.ok, codeOf(before));

  // ── 3. Server-side pricing ─────────────────────────────────
  console.log("\n3. Server-side pricing");
  const linked = await db.propertyExperience.findFirst({
    where: { propertyId: property.id },
    select: { experienceId: true },
  });
  const experience = linked
    ? await db.experience.findUnique({
        where: { id: linked.experienceId },
        select: { id: true, pricePerGuestCents: true, maxGuests: true },
      })
    : null;
  const priced = await reserveStay(
    db,
    carol.id,
    input(property.id, day(10), day(14), {
      experiences: experience ? [{ experienceId: experience.id, guests: 2 }] : [],
    }),
  );
  if (priced.ok) {
    const expected = calculateQuote({
      nightlyRateCents: property.nightlyRateCents,
      nights: 4,
      experiences: experience ? [{ pricePerGuestCents: experience.pricePerGuestCents, guests: 2 }] : [],
    });
    const stored = await db.booking.findUniqueOrThrow({
      where: { id: priced.booking.id },
      select: { totalCents: true, staySubtotalCents: true, serviceFeeCents: true, taxCents: true, status: true, holdExpiresAt: true },
    });
    check("stored total equals the server quote", stored.totalCents === expected.totalCents, `${stored.totalCents} vs ${expected.totalCents}`);
    check("stored fee and tax equal the server quote", stored.serviceFeeCents === expected.serviceFeeCents && stored.taxCents === expected.taxCents);
    check("new reservation is a PENDING hold with an expiry", stored.status === "PENDING" && stored.holdExpiresAt !== null);
  } else {
    check("priced reservation succeeds", false, codeOf(priced));
  }
  const parsed = bookingInputSchema.safeParse({
    ...input(property.id, day(10), day(14)),
    totalCents: 1,
    nightlyRateCents: 1,
  });
  check("client-sent prices are stripped at the boundary", parsed.success && !("totalCents" in parsed.data) && !("nightlyRateCents" in parsed.data));

  // ── 4. Hold expiry ─────────────────────────────────────────
  console.log("\n4. Hold expiry");
  await releaseHolds();
  const stale = await reserveStay(db, alice.id, input(property.id, day(20), day(22)), new Date(Date.now() - 20 * 60_000));
  check("setup: a hold that expired 5 minutes ago exists", stale.ok, codeOf(stale));
  const takeover = await reserveStay(db, bob.id, input(property.id, day(20), day(22)));
  check("another guest can take dates whose hold expired", takeover.ok, codeOf(takeover));
  if (stale.ok) {
    const row = await db.booking.findUniqueOrThrow({ where: { id: stale.booking.id }, select: { status: true, cancellationReason: true } });
    check("the expired hold was cancelled with a reason", row.status === "CANCELLED" && row.cancellationReason === HOLD_EXPIRED_REASON, JSON.stringify(row));
    const late = await confirmReservation(db, alice.id, stale.booking.reference);
    check("confirming an expired hold fails with HOLD_EXPIRED", !late.ok && late.code === "HOLD_EXPIRED", JSON.stringify(late));
  }
  const pendingNoHold = await db.booking
    .create({
      data: {
        reference: "SLN-NOHOLD1",
        userId: alice.id,
        propertyId: property.id,
        checkIn: new Date("2035-06-01T00:00:00Z"),
        checkOut: new Date("2035-06-03T00:00:00Z"),
        nights: 2,
        guests: 2,
        status: BookingStatus.PENDING,
        staySubtotalCents: 1,
        serviceFeeCents: 1,
        taxCents: 1,
        totalCents: 3,
      },
    })
    .then(() => false)
    .catch(() => true);
  check("the database rejects a PENDING row with no hold expiry", pendingNoHold);

  // ── 5. Confirmation ────────────────────────────────────────
  console.log("\n5. Confirmation");
  await releaseHolds();
  const toConfirm = await reserveStay(db, dave.id, input(property.id, day(30), day(33)));
  if (toConfirm.ok) {
    const ref = toConfirm.booking.reference;
    const stranger = await confirmReservation(db, alice.id, ref);
    check("another guest cannot confirm it (NOT_FOUND)", !stranger.ok && stranger.code === "NOT_FOUND", JSON.stringify(stranger));
    const first = await confirmReservation(db, dave.id, ref);
    check("the owner confirms it", first.ok && !first.alreadyConfirmed, JSON.stringify(first));
    const again = await confirmReservation(db, dave.id, ref);
    check("confirming twice is harmless (idempotent)", again.ok && again.alreadyConfirmed, JSON.stringify(again));
    const row = await db.booking.findUniqueOrThrow({ where: { id: toConfirm.booking.id }, select: { status: true, holdExpiresAt: true } });
    check("confirmed row is CONFIRMED with the hold cleared", row.status === "CONFIRMED" && row.holdExpiresAt === null);
  } else {
    check("confirmation setup", false, codeOf(toConfirm));
  }

  // ── 6. Cancellation policy ─────────────────────────────────
  console.log("\n6. Cancellation");
  await releaseHolds();
  const release = await reserveStay(db, carol.id, input(property.id, day(40), day(42)));
  if (release.ok) {
    const released = await cancelReservation(db, carol.id, release.booking.reference, undefined);
    check("a pending hold can be released", released.ok && !released.wasConfirmed, JSON.stringify(released));
    const rebook = await reserveStay(db, bob.id, input(property.id, day(40), day(42)));
    check("released dates are bookable again immediately", rebook.ok, codeOf(rebook));
  }
  const toCancel = await reserveStay(db, alice.id, input(property.id, day(50), day(53)));
  if (toCancel.ok) {
    const ref = toCancel.booking.reference;
    await confirmReservation(db, alice.id, ref);
    const tooLate = await cancelReservation(
      db,
      alice.id,
      ref,
      undefined,
      new Date(`${addDaysIso(day(50), -Math.max(0, property.freeCancellationDays - 1))}T12:00:00Z`),
    );
    check("inside the free window's closing days, cancellation is refused", !tooLate.ok && tooLate.code === "CANCELLATION_NOT_ALLOWED", JSON.stringify(tooLate));
    const stranger = await cancelReservation(db, bob.id, ref, undefined);
    check("another guest cannot cancel it (NOT_FOUND)", !stranger.ok && stranger.code === "NOT_FOUND", JSON.stringify(stranger));
    const ok = await cancelReservation(db, alice.id, ref, undefined);
    check("a confirmed stay cancels inside the free window", ok.ok && ok.wasConfirmed, JSON.stringify(ok));
    const twice = await cancelReservation(db, alice.id, ref, undefined);
    check("cancelling twice is refused (terminal state)", !twice.ok && twice.code === "INVALID_STATE", JSON.stringify(twice));
  }

  // ── 7. Limits and validation ───────────────────────────────
  console.log("\n7. Limits and validation");
  await releaseHolds();
  const tooMany: ReserveResult[] = [];
  for (let i = 0; i <= MAX_ACTIVE_HOLDS_PER_USER; i += 1) {
    tooMany.push(await reserveStay(db, dave.id, input(property.id, day(60 + i * 5), day(62 + i * 5))));
  }
  // dave's earlier reservation was confirmed, so he starts this test with 0 live holds
  check(
    `a guest can hold at most ${MAX_ACTIVE_HOLDS_PER_USER} unconfirmed reservations`,
    tooMany.slice(0, MAX_ACTIVE_HOLDS_PER_USER).every((r) => r.ok) && !tooMany[MAX_ACTIVE_HOLDS_PER_USER]!.ok && codeOf(tooMany[MAX_ACTIVE_HOLDS_PER_USER]!) === "TOO_MANY_HOLDS",
    tooMany.map(codeOf).join(","),
  );
  const crowd = await reserveStay(db, bob.id, input(property.id, day(90), day(92), { guests: property.maxGuests + 1 }));
  check("more guests than the stay sleeps is refused", !crowd.ok && crowd.code === "GUEST_LIMIT", codeOf(crowd));
  const unlinked = await db.experience.findFirst({
    where: { properties: { none: { propertyId: property.id } } },
    select: { id: true },
  });
  if (unlinked) {
    const bad = await reserveStay(db, bob.id, input(property.id, day(90), day(92), { experiences: [{ experienceId: unlinked.id, guests: 1 }] }));
    check("an experience not offered by this stay is refused", !bad.ok && bad.code === "INVALID_EXPERIENCE", codeOf(bad));
  }
  const bogus = await reserveStay(db, bob.id, input("does-not-exist", day(90), day(92)));
  check("an unknown property is refused", !bogus.ok && bogus.code === "PROPERTY_UNAVAILABLE", codeOf(bogus));

  const past = bookingInputSchema.safeParse(input(property.id, "2020-01-01", "2020-01-03"));
  check("zod rejects a check-in in the past", !past.success);
  const backwards = bookingInputSchema.safeParse(input(property.id, day(5), day(5)));
  check("zod rejects a zero-night stay", !backwards.success);
  const long = bookingInputSchema.safeParse(input(property.id, day(0), day(45)));
  check("zod rejects a stay over 30 nights", !long.success);
  const dup = bookingInputSchema.safeParse(
    input(property.id, day(0), day(2), { experiences: [{ experienceId: "a", guests: 1 }, { experienceId: "a", guests: 1 }] }),
  );
  check("zod rejects the same experience twice", !dup.success);

  // ── 8. Status map ──────────────────────────────────────────
  console.log("\n8. Status transitions");
  check("PENDING -> CONFIRMED allowed", canTransition("PENDING", "CONFIRMED"));
  check("CONFIRMED -> CHECKED_IN -> COMPLETED allowed", canTransition("CONFIRMED", "CHECKED_IN") && canTransition("CHECKED_IN", "COMPLETED"));
  check("CANCELLED and COMPLETED are terminal", !canTransition("CANCELLED", "CONFIRMED") && !canTransition("COMPLETED", "CANCELLED"));
  check("PENDING cannot jump to COMPLETED", !canTransition("PENDING", "COMPLETED"));
  const early = getCancellationPolicy(
    { status: "CONFIRMED", checkIn: "2035-03-10", freeCancellationDays: 7 },
    new Date("2035-03-03T12:00:00Z"),
  );
  check("policy: still free on the last free day (7 days before arrival)", early.canCancel && early.freeUntil === "2035-03-03", JSON.stringify(early));
  const late = getCancellationPolicy(
    { status: "CONFIRMED", checkIn: "2035-03-10", freeCancellationDays: 7 },
    new Date("2035-03-04T00:00:00Z"),
  );
  check("policy: blocked the day after the free window closes", !late.canCancel && late.kind === "blocked", JSON.stringify(late));
}

main()
  .catch((error: unknown) => {
    console.error("\nVerification crashed:", error);
    failures.push("crash");
  })
  .finally(async () => {
    try {
      await cleanup();
    } finally {
      await db.$disconnect();
    }
    console.log(`\n${passed} checks passed, ${failures.length} failed.`);
    if (failures.length > 0) {
      console.log(`Failed: ${failures.join("; ")}`);
      process.exit(1);
    }
  });
