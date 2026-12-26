import type { Metadata } from "next";
import { HomeExperience } from "@/components/home/home-experience";
import { getFeaturedExperiences } from "@/lib/data/experiences";
import { getFeaturedProperties } from "@/lib/data/properties";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Regenerate at most every 5 minutes; featured content changes rarely.
export const revalidate = 300;

export default async function HomePage() {
  const [stays, experiences] = await Promise.all([
    getFeaturedProperties(6),
    getFeaturedExperiences(4),
  ]);

  return <HomeExperience stays={stays} experiences={experiences} />;
}
