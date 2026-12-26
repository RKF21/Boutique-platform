# Deploying Solenne (Supabase + Vercel + Resend)

About 30 minutes. The order matters, and the reason is in step 3.

## 0. Before you start

- Node 22 locally (`node -v`), the repo in GitHub, accounts on Supabase, Vercel and (optionally) Resend.
- `npm run check` passes locally.

## 1. Supabase

1. Create a project. Save the database password somewhere safe.
2. **Project Settings → Database → Connection string.** Copy two strings:
   - **Transaction pooler** (port **6543**) → this is `DATABASE_URL`. Append `?pgbouncer=true`.
   - **Session pooler** (port **5432**) → this is `DIRECT_URL`.
3. If your own network has no IPv6, use the *session pooler* string for `DIRECT_URL`, not the
   `db.<ref>.supabase.co` direct string: the direct host is IPv6-only unless you buy the IPv4 add-on.
4. Free projects are **paused after a period of inactivity** (about a week at the time of writing; confirm in your
   dashboard). A paused project means a dead demo. Restore it from the dashboard before showing a client, or point a
   free uptime monitor at `/api/health` so it never goes quiet.

## 2. Prepare the database from your machine (once)

Put the production strings in your local `.env`, then:

```powershell
npm install
npm run db:push          # tables
npm run db:constraints   # overlap protection, hold rule, row-level security (idempotent)
npm run db:seed          # sample content and demo accounts
npm run verify           # optional but recommended: proves the booking rules against THIS database
```

## 3. Vercel

Do step 2 **first**. `/` and `/experiences` are rendered at build time and read the database, so the first build
fails if the tables do not exist yet. (After that, if the database is briefly unreachable, those pages keep serving
their last good copy while a refresh is retried.)

1. **Add New → Project**, import the repository. Framework: Next.js. Node.js version: **22.x**
   (`package.json` already requests it).
2. **Environment variables** (Production, and Preview if you use previews):

| Name | Value |
| --- | --- |
| `DATABASE_URL` | transaction pooler, port 6543, `?pgbouncer=true` |
| `BETTER_AUTH_SECRET` | a new random 32+ character secret. Never reuse the local one. |
| `BETTER_AUTH_URL` | the exact production origin, e.g. `https://solenne.vercel.app` or your domain. No trailing slash. |
| `DEMO_LOGINS` | `true` for a public demo, otherwise `false` (see "Public demo" below) |
| `RESEND_API_KEY` | optional (step 5) |
| `EMAIL_FROM` | optional (step 5) |

   `DIRECT_URL` is not needed on Vercel: only your machine's CLI uses it.
3. Deploy. If you later change `BETTER_AUTH_URL` (for instance when adding a custom domain), **redeploy**: it is read
   at build time for the sitemap, canonical links and share images.

Deployment URLs are handled for you: the app also trusts the deployment's own `*.vercel.app` hostname (exact match,
no wildcard), so opening the Vercel alias or a preview link does not fail sign-in even if `BETTER_AUTH_URL` is a custom domain.

## 4. Verify the live site

```powershell
npm run smoke -- https://your-site.vercel.app --demo
```

Every line should show a tick. It checks that pages render real content, unknown pages are real 404s, the sitemap
and robots file exist, `/api/health` reaches the database, security headers are present, signed-out visitors are
redirected, and (with `--demo`) that the guest and host demo accounts land where they should.
Then do one human pass: sign in as each demo user, hold dates on a stay, and open the page on a phone.

## 5. Email (optional)

Without `RESEND_API_KEY` nothing breaks: messages are printed to the Vercel function logs.

- With a key but the default `onboarding@resend.dev` sender, Resend only delivers to **your own account's email**.
  Anything else is rejected, logged, and never blocks a booking. Use your own address for the guest account to test.
- To email real guests, verify a domain in Resend, then set `EMAIL_FROM` to `Solenne <bookings@your-domain>`.
- Addresses ending in `.test` (the demo accounts) are never sent to, on purpose.

## 6. Public demo: read this before sharing the link

With `DEMO_LOGINS=true`, anyone can press *Demo Host Admin* and gets a **real** operator account: they can change
reservation statuses and hide or edit stays and experiences. For a portfolio piece that is the point, but:

- re-seed before every important showing: `npm run db:seed` (it **deletes** stays, experiences, bookings, reviews and
  wishlists, then recreates them (accounts are kept); sample pending holds are given a 36-hour window, so seed within a day or two of a demo);
- set `DEMO_LOGINS` to `false` and redeploy when the demo window is over; the accounts then stay but the buttons vanish
  (change or delete the demo users' passwords if you keep the database);
- never put real customer data in the same database as a public demo.

## 7. Day-two checklist

- [ ] Delete `app/favicon.ico` (the create-next-app default) so the generated Solenne icon is used.
- [ ] Add the production URL to your GitHub repo description and the README.
- [ ] Submit `/sitemap.xml` in Google Search Console once the domain is final.
- [ ] Share one link on a messaging app to see the share card render.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Build fails with "Can't reach database server" or a missing table | Step 2 was skipped, or the project is paused. Run it, then redeploy. |
| Build fails "Invalid environment variables" | A variable from step 3 is missing in the environment being built (Production vs Preview). |
| Sign-in says "Invalid origin" | `BETTER_AUTH_URL` does not match the address in the browser and it is not a Vercel hostname. Fix the variable and redeploy. |
| Demo buttons are missing | `DEMO_LOGINS` is not exactly `true`. |
| Demo buttons say "Demo account unavailable" | The database has not been seeded, or was reseeded against another database. Run `npm run db:seed`. |
| `db:push` hangs or times out from your PC | You used the IPv6-only direct string. Use the session pooler string for `DIRECT_URL`. |
| Emails never arrive | Expected for `.test` addresses and for any recipient other than your Resend account until a domain is verified. See step 5. |
