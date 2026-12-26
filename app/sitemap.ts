import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";

// Rebuilt at most hourly, so a stay published or hidden in the console reaches crawlers quickly.
export const revalidate = 3600;

/**
 * Public, indexable pages only. Account pages (/trips, /booking, /admin) are private and
 * excluded here and in robots.ts. Static routes carry no lastModified on purpose: claiming
 * "modified now" on every rebuild teaches crawlers to ignore the field.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/stays"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/experiences"), changeFrequency: "weekly", priority: 0.8 },
  ];

  try {
    const stays = await prisma.property.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
      orderBy: { name: "asc" },
    });

    return [
      ...staticRoutes,
      ...stays.map((stay) => ({
        url: absoluteUrl(`/stays/${stay.slug}`),
        lastModified: stay.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ];
  } catch (error) {
    // A sitemap must never take a deploy down. Serve the static routes and log why.
    console.error("[sitemap] could not load stays, serving static routes only", error);
    return staticRoutes;
  }
}
