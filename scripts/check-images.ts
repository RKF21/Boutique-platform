/**
 * Verifies every remote image used by the seed actually resolves.
 * Run: npm run images:check   (tsx scripts/check-images.ts)
 * Prints any URL that does not return an image, so you can swap its photo ID in
 * prisma/seed-data.ts and re-run `npm run db:seed`.
 */
import { EXPERIENCES, STAYS } from "../prisma/seed-data";

async function check(url: string): Promise<{ ok: boolean; detail: string }> {
  try {
    const res = await fetch(url, { method: "HEAD", redirect: "follow" });
    const type = res.headers.get("content-type") ?? "";
    const ok = res.ok && type.startsWith("image/");
    return { ok, detail: `${res.status} ${type}` };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : String(error) };
  }
}

async function main(): Promise<void> {
  const entries: { owner: string; url: string }[] = [
    ...STAYS.flatMap((s) => [s.hero, ...s.gallery].map((url) => ({ owner: s.slug, url }))),
    ...EXPERIENCES.map((e) => ({ owner: e.slug, url: e.image })),
  ];
  const unique = Array.from(new Map(entries.map((e) => [e.url, e])).values());

  let failures = 0;
  for (const entry of unique) {
    const result = await check(entry.url);
    if (!result.ok) {
      failures++;
      console.log(`FAIL  ${entry.owner}  ${result.detail}\n      ${entry.url}`);
    }
  }

  console.log(
    failures === 0
      ? `All ${unique.length} images resolve.`
      : `${failures} of ${unique.length} images failed. Replace those photo IDs in prisma/seed-data.ts.`,
  );
  process.exitCode = failures === 0 ? 0 : 1;
}

void main();
