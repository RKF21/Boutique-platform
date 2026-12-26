/**
 * Post-deploy smoke test. Hits a running site over HTTP and checks the things that break first:
 * public pages, SEO files, the health endpoint, auth redirects and security headers.
 *
 *   npm run smoke                                  -> http://localhost:3000
 *   npm run smoke -- https://your-app.vercel.app
 *   npm run smoke -- https://your-app.vercel.app --demo
 *
 * --demo also signs in as the seeded Demo Guest and Demo Host and checks that each can (and
 * cannot) open /trips and /admin. It needs the database to be seeded (npm run db:seed).
 * Exit code is 0 only when every check passes, so it can gate a deploy.
 */
import { DEMO_ACCOUNTS } from "../lib/demo";

const args = process.argv.slice(2);
const withDemo = args.includes("--demo");
const target = args.find((a) => !a.startsWith("--")) ?? "http://localhost:3000";
const base = target.replace(/\/+$/, "");
const REDIRECTS = new Set([301, 302, 303, 307, 308]);

let failures = 0;

function report(ok: boolean, name: string, detail = "") {
  if (!ok) failures += 1;
  console.log(`${ok ? "  ✔" : "  ✘"} ${name}${detail ? `  (${detail})` : ""}`);
}

async function get(path: string, init: RequestInit = {}) {
  return fetch(`${base}${path}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(30_000),
    ...init,
  });
}

async function check(name: string, run: () => Promise<{ ok: boolean; detail?: string }>) {
  try {
    const { ok, detail } = await run();
    report(ok, name, detail);
  } catch (error) {
    report(false, name, error instanceof Error ? error.message : String(error));
  }
}

const expectStatus = (path: string, status: number, contains?: string, init?: RequestInit) => async () => {
  const res = await get(path, init);
  const body = contains ? await res.text() : "";
  const ok = res.status === status && (!contains || body.includes(contains));
  return { ok, detail: `HTTP ${res.status}${contains && !body.includes(contains) ? `, missing "${contains}"` : ""}` };
};

/**
 * A redirect is either a real HTTP 3xx (the proxy, or a page that redirects before streaming) or,
 * on pages with a loading.tsx, an in-stream redirect: HTTP 200 whose body carries Next's
 * __next-page-redirect marker. Both send the visitor to the same place.
 */
const expectRedirectTo = (path: string, locationPart: string, init?: RequestInit) => async () => {
  const res = await get(path, init);
  const location = res.headers.get("location") ?? "";
  if (REDIRECTS.has(res.status)) {
    return { ok: location.includes(locationPart), detail: `HTTP ${res.status} -> ${location || "no location"}` };
  }
  const body = res.status === 200 ? await res.text() : "";
  const streamed = body.includes("__next-page-redirect") && body.includes(locationPart);
  return { ok: streamed, detail: streamed ? "HTTP 200, in-stream redirect" : `HTTP ${res.status}, no redirect` };
};

/** Signs in through Better Auth and returns a Cookie header, or null. */
async function signIn(email: string, password: string): Promise<string | null> {
  const res = await fetch(`${base}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) return null;
  const cookies = res.headers.getSetCookie().map((c) => c.split(";")[0]).filter(Boolean);
  return cookies.length > 0 ? cookies.join("; ") : null;
}

async function main() {
  console.log(`\nSmoke test: ${base}${withDemo ? "  (with demo sign-ins)" : ""}\n`);

  console.log("Public pages");
  // Content markers, not just status: pages with a loading.tsx stream a skeleton under HTTP 200
  // even when the real page then fails, so a bare 200 proves nothing about whether data loaded.
  await check("home renders its content", expectStatus("/", 200, "Stay somewhere that stays with you"));
  await check("/stays renders its content", expectStatus("/stays", 200, "Places chosen one at a time"));
  await check("/experiences renders its content", expectStatus("/experiences", 200, "The part of the trip you will tell people about"));
  await check("/sign-in renders", expectStatus("/sign-in", 200, "Sign in"));
  await check("unknown route is a real 404", expectStatus("/this-route-does-not-exist", 404));
  await check("hidden or unknown stay is a real 404", expectStatus("/stays/no-such-stay-0000", 404));

  console.log("\nSEO and operations");
  await check("sitemap.xml lists the stays page", expectStatus("/sitemap.xml", 200, "/stays"));
  await check("robots.txt points at the sitemap", expectStatus("/robots.txt", 200, "Sitemap:"));
  await check("robots.txt keeps /admin out", expectStatus("/robots.txt", 200, "Disallow: /admin"));
  await check("health endpoint reaches the database", async () => {
    const res = await get("/api/health");
    const json = (await res.json().catch(() => ({}))) as { status?: string; database?: string };
    return { ok: res.status === 200 && json.status === "ok" && json.database === "up", detail: `HTTP ${res.status} ${JSON.stringify(json)}` };
  });
  await check("share image is served", async () => {
    const html = await (await get("/")).text();
    const match = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/);
    if (!match?.[1]) return { ok: false, detail: "no og:image tag on home" };
    // The tag holds the production origin; re-aim it at the site under test (works for previews too).
    const url = new URL(match[1]);
    const res = await get(`${url.pathname}${url.search}`);
    return { ok: res.status === 200 && (res.headers.get("content-type") ?? "").startsWith("image/"), detail: `HTTP ${res.status}` };
  });
  await check("security headers are sent", async () => {
    const res = await get("/");
    const ok = res.headers.get("x-content-type-options") === "nosniff" && (res.headers.get("content-security-policy") ?? "").includes("frame-ancestors");
    return { ok };
  });
  await check("x-powered-by is hidden", async () => ({ ok: !(await get("/")).headers.has("x-powered-by") }));

  console.log("\nSigned-out visitors are kept out");
  await check("/trips redirects to sign-in", expectRedirectTo("/trips", "/sign-in"));
  await check("/admin redirects to sign-in", expectRedirectTo("/admin", "/sign-in"));
  await check("/booking/<ref> redirects to sign-in", expectRedirectTo("/booking/SLN-AAAAAA", "/sign-in"));

  if (withDemo) {
    console.log("\nDemo accounts and roles");
    const guest = DEMO_ACCOUNTS.find((a) => a.role === "GUEST");
    const host = DEMO_ACCOUNTS.find((a) => a.role === "HOST_ADMIN");
    if (!guest || !host) {
      report(false, "demo accounts are defined in lib/demo.ts");
    } else {
      const guestCookie = await signIn(guest.email, guest.password);
      report(guestCookie !== null, "Demo Guest can sign in");
      const hostCookie = await signIn(host.email, host.password);
      report(hostCookie !== null, "Demo Host can sign in");

      if (guestCookie) {
        await check("guest sees /trips", expectStatus("/trips", 200, "Guest concierge", { headers: { cookie: guestCookie } }));
        await check("guest is bounced from /admin to /trips", expectRedirectTo("/admin", "/trips", { headers: { cookie: guestCookie } }));
      }
      if (hostCookie) {
        await check("host sees /admin", expectStatus("/admin", 200, "Operator console", { headers: { cookie: hostCookie } }));
      }
    }
  }

  console.log(failures === 0 ? "\nAll checks passed.\n" : `\n${failures} check${failures === 1 ? "" : "s"} FAILED.\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
