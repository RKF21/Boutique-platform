# How Solenne keeps bookings safe

*A plain-language explanation for owners and clients. Engineers: the code is in `lib/booking/`, the database rules
in `prisma/sql/01_integrity_and_security.sql`.*

## The problem

Two guests look at the same villa for the same weekend. Both click "reserve" within the same second. A careless
system lets both succeed, and someone arrives to a house that is already taken. This is the failure that costs a
hospitality business money and trust, so it is the one this platform is built around.

## The guarantee

**The database itself refuses to store two live reservations for overlapping nights of the same property.**

That rule is enforced inside the database, not just in the application. Even if two requests arrive at the exact
same instant, even if the application had a bug, the database lets one through and rejects the other. The guest who
loses sees a polite message ("Those dates were just taken. Please choose different dates.") and is never shown an error.

Back-to-back stays are allowed: a guest can check in on the morning another checks out.

## How a reservation moves

```
  PENDING  ──►  CONFIRMED  ──►  CHECKED_IN  ──►  COMPLETED
     │              │
     └──────────────┴──────►  CANCELLED
```

1. **Hold (PENDING).** When a guest chooses dates, the dates are held for **15 minutes**. Nobody else can book them
   in that window. Each guest can keep at most **3** holds open at once, so no one can lock up the calendar.
2. **Confirm (CONFIRMED).** Confirming inside the window completes the reservation and sends the confirmation email.
   Clicking twice is harmless.
3. **Hold lapses.** If the 15 minutes pass, the dates are released automatically and anyone can book them.
   A guest who confirms too late is told their hold expired, and is never half-booked.
4. **Stay (CHECKED_IN, COMPLETED).** The host team moves a reservation through these as the guest arrives and leaves.
5. **Cancel (CANCELLED).** Guests can cancel online up to each property's free-cancellation cut-off (7 days before
   arrival by default). After that, the host team handles it. A cancelled or expired reservation is final; the guest
   simply books again, and availability is checked from scratch.

Only the moves in the diagram are possible. A completed stay cannot be cancelled, a cancelled one cannot be revived,
and a stay cannot skip from confirmed straight to completed. This is enforced in the server for guests and for the
host console alike.

## Prices cannot be tampered with

The price a guest sees while choosing is a preview. When they reserve, the server **recalculates everything from the
database**: nightly rate × nights, plus each chosen experience × guests, plus the 8% service fee and 10% tax. Any
price sent from the browser is discarded. All money is handled as whole cents, so there are no rounding drifts.
The server also checks that the party fits the property, and that every chosen experience is actually offered with
that stay and fits the party.

## Who can do what

- Guests can see, confirm and cancel **only their own** reservations. Asking about someone else's reference behaves as
  "not found".
- Reviews are accepted only from the guest who stayed, only after the stay is completed, and only once.
- Everything in the operator console re-checks the host role on the server for every change, not just when the page loads.
- The database also has row-level security switched on for every table, so the public database API exposes nothing.

## How we know it works

The repository includes two verification suites that run against a real database (`npm run verify`). Among other
things they prove that:

- several simultaneous requests for the same dates produce **exactly one** reservation, and every other request gets a
  friendly "dates taken" answer rather than an error;
- overlapping by one night, or sitting inside an existing stay, is refused, while back-to-back stays are allowed;
- the stored total equals the server's own calculation, and prices sent by a browser are ignored;
- an expired hold frees the dates for someone else, and confirming it afterwards fails cleanly;
- three simultaneous "confirm" clicks result in exactly one winner;
- every illegal status move is refused, and the legal ones succeed;
- reviews are refused for stays that are not completed, and a double-submit creates one review;
- bad input (past dates, zero nights, unknown categories, images from untrusted hosts) is rejected at the boundary.

After deployment, `npm run smoke` confirms the live site is up, serving real content, protecting private pages and
reaching its database.

## What this prototype does not do

There is **no payment step**: confirming a reservation does not charge a card. The hold-then-confirm design is where a
payment provider belongs (hold dates, take payment, then confirm). Emails to reserved test addresses
(`@solenne.test`) are logged, never sent, by design.
