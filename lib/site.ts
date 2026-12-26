import "server-only";
import { env } from "@/lib/env";

export const SITE_NAME = "Solenne";

export const SITE_DESCRIPTION =
  "Curated boutique hotels, architectural private villas and intimate resorts, paired with local culinary and cultural experiences.";

/**
 * The public origin of the site. It comes from BETTER_AUTH_URL on purpose: that value has to be
 * the real production origin for sign-in to work at all, so reusing it means there is no second
 * variable to forget when deploying. Sitemap, robots, canonical links and Open Graph URLs all use it.
 */
export function siteOrigin(): string {
  return new URL(env.BETTER_AUTH_URL).origin;
}

export function absoluteUrl(path = "/"): string {
  return new URL(path, siteOrigin()).toString();
}

/**
 * Serialises structured data for a <script type="application/ld+json"> tag. "<" is escaped so
 * text typed into the operator console (a property name, say) can never close the script tag.
 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
