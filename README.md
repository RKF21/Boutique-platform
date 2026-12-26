# Solenne

A boutique hospitality platform: guests discover curated hotels, private villas and resorts, book a stay with
add-on experiences, and manage their trips. A host team runs the whole operation from a role-protected console.

It is a complete small business rather than a brochure site: a real database, accounts, a concurrency-safe
booking engine, transactional email and an operator back office, wrapped in a scroll-choreographed front end.

**Try it in two clicks:** open the sign-in page and use *Demo Guest* or *Demo Host Admin*.
A five-minute guided walk-through is in [`docs/DEMO-TOUR.md`](docs/DEMO-TOUR.md).

| For | Read |
| --- | --- |
| Someone evaluating the project | [`docs/DEMO-TOUR.md`](docs/DEMO-TOUR.md), [`docs/BOOKING-SAFETY.md`](docs/BOOKING-SAFETY.md) |
| Someone deploying it | [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) |
| A developer | The rest of this file |

## What is in it

- **Public discovery** (`/`, `/stays`, `/experiences`): database-backed listings; `/stays` filters by category,
  destination, guests, nightly price, dates (checked against live availability) and amenities, all in shareable URLs.
- **Booking engine** (`/stays/[slug]`): date and guest picker, optional experience add-ons, live itemised pricing,
  a timed hold, then confirmation. Two guests can never hold the same dates (see below).
- **Guest portal** (`/trips`): upcoming and past stays with itineraries and reference codes, cancellation inside the
  stay's free-cancellation window, a wishlist, and reviews that only exist after a completed stay.
- **Operator console** (`/admin`, `HOST_ADMIN` only): KPIs, a sortable, searchable, paginated reservations table with
  status actions, and forms to create, edit and hide stays and experiences.
- **Email**: confirmation and cancellation messages through Resend, with a logged fallback so local work never needs a key.

## Stack

Next.js (App Router, React 19, strict TypeScript) · Tailwind CSS v4 with shadcn/ui on Base UI · TanStack Table ·
GSAP (ScrollTrigger, SplitText, Flip, DrawSVG) with Lenis smooth scroll · Prisma 7 on Supabase Postgres ·
Zod · Better Auth · Resend. Nothing else.

## How it is organised

```
app/                 routes, route-level loading/error/not-found, sitemap, robots, icons, OG image
  api/auth/[...all]  Better Auth handler          api/health   liveness + database check
components/          ui/ (shadcn primitives) and one folder per feature (stays, booking, trips, admin, ...)
lib/
  booking/           THE RULES: service.ts (reserve, confirm, cancel), hold.ts, status.ts, admin-service.ts
  actions/           Server Actions: authenticate -> validate (zod) -> call a service -> revalidate/email
  data/              read-only queries, lean `select`s
  validation/        zod schemas shared by client forms and server boundaries
  pricing.ts         the only place money is calculated (integer cents)
  auth.ts session.ts Better Auth config; getSession/requireUser/requireAdmin/assertAdmin
  motion.ts gsap.ts  chapter theming and reveals; one-time plugin registration
prisma/              schema.prisma, seed.ts, sql/01_integrity_and_security.sql
scripts/             verify-booking, verify-day4 (against a real DB), smoke (against a running site)
proxy.ts             optimistic cookie redirect for /trips, /admin, /booking (never the real authorisation)
```

Three design decisions worth knowing:

1. **Rules live in services, not in actions.** `lib/booking/service.ts` takes the database client as an argument
   and knows nothing about Next.js, sessions or email, so the same code is exercised by the verification scripts
   against a real database. Server Actions are thin: authenticate, validate, delegate, notify.
2. **Authorisation is checked where data changes.** Prisma bypasses Supabase row-level security, so every Server
   Action calls `getSession()` / `assertAdmin()` itself and checks ownership. `proxy.ts` only saves signed-out
   visitors a round trip. RLS is also enabled on every table, so the public Supabase Data API exposes nothing.
3. **The database is the referee for bookings.** See [`docs/BOOKING-SAFETY.md`](docs/BOOKING-SAFETY.md).

## Run it locally (Windows, PowerShell)

Requires Node 22 and a Supabase project (the free tier is enough).

```powershell
npm install
Copy-Item .env.example .env       # then fill in the values; see the comments in the file
npm run db:push                   # create the tables
npm run db:constraints            # overlap protection, hold rule, row-level security (safe to re-run)
npm run db:seed                   # 10 stays, 8 experiences, sample bookings, reviews, demo accounts
npm run dev                       # http://localhost:3000
```

Generate `BETTER_AUTH_SECRET` with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.

### Environment

| Variable | Needed | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Supabase transaction pooler, port 6543, `?pgbouncer=true`. Used by the running app. |
| `DIRECT_URL` | for CLI | Port 5432 (session pooler or direct). Used only by `db:push`, `db:constraints`, `db:seed`. |
| `BETTER_AUTH_SECRET` | yes | 32+ characters. |
| `BETTER_AUTH_URL` | yes | The public origin. Also drives sitemap, canonical links and email links. |
| `DEMO_LOGINS` | no | `true` shows the one-click demo buttons. Default `false`. |
| `RESEND_API_KEY` | no | Without it, emails are printed to the server console and nothing fails. |
| `EMAIL_FROM` | no | Defaults to Resend's `onboarding@resend.dev`. |

### Scripts

| Command | What it does |
| --- | --- |
| `npm run check` | Typecheck and lint. Both are clean; keep it that way. |
| `npm run verify` | Runs both verification suites against your database (concurrent bookings, hold expiry, status moves, reviews, wishlist, validation). Creates and removes its own rows, in the year 2035. |
| `npm run smoke -- <url> [--demo]` | Post-deploy check of a running site: pages render real content, 404s are real, SEO files, health, security headers, auth redirects, and with `--demo` the two roles. |
| `npm run db:seed` | Rebuilds sample content. **Deletes** stays, experiences, bookings, reviews and wishlists first (accounts are kept). |
| `npm run images:check` | Confirms every seeded image URL still resolves. |

## Motion system

One cohesive set of GSAP techniques, all built on `transform`, `opacity` and `clip-path`:
masked line-by-line headlines (SplitText), scrubbed clip-path frames, a pinned horizontal collection rail with inner
parallax, Flip-driven filtering and layout morphing, a scroll-drawn SVG itinerary, and background/ink colour that
shifts between three "chapters" and reverses cleanly on scroll-up. Lenis is driven from GSAP's ticker so there is
one animation loop. Pinned and horizontal sequences are inside `gsap.matchMedia()`: phones get a native swipeable
rail, and `prefers-reduced-motion` turns the choreography off (colours still change, instantly). A global CSS rule
covers the CSS-driven transitions (menus, sheets, dialogs).

## Known limits (deliberate)

- **No payments.** "Confirm" completes the reservation; there is no card step. The hold-then-confirm shape is where
  a payment provider would slot in. The summary says so ("Nothing is charged today").
- **Auth rate limiting is per server instance.** Better Auth's built-in limiter keeps counts in memory, which on
  serverless is not shared between instances. For real traffic, move it to the database or Redis.
- **Schema changes use `prisma db push`**, not migration files. Fine for a fresh project; adopt `prisma migrate`
  before a second developer or a live database with data you cannot lose.
- **The admin reservations table loads the 500 most recent reservations** and sorts, filters and pages them in the
  browser. That is right for this scale; the page says when the cap applies. Move to server-side paging if one
  property group ever approaches that volume.
- **Security headers are the safe subset** (`nosniff`, frame blocking, referrer and permissions policy, form and
  base-URI limits). A full script CSP needs per-request nonces, which would make every page dynamic.
