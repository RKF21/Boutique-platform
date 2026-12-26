import type { Metadata } from "next";
import { PageMotion } from "@/components/motion/page-motion";
import { StaysExplorer } from "@/components/stays/explorer";
import { DISPLAY, tone } from "@/lib/design";
import { getStayFilterOptions, searchProperties } from "@/lib/data/properties";
import { getFavoriteIds } from "@/lib/data/wishlist";
import { getSession } from "@/lib/session";
import { parseStaysSearch, type RawSearchParams } from "@/lib/validation/search";

export const metadata: Metadata = {
  title: "Stays",
  description:
    "Boutique hotels, architectural private villas and intimate resorts, chosen one at a time.",
  alternates: { canonical: "/stays" },
};

type PageProps = {
  searchParams: Promise<RawSearchParams>;
};

export default async function StaysPage({ searchParams }: PageProps) {
  const filters = parseStaysSearch(await searchParams);

  const [stays, options, session] = await Promise.all([
    searchProperties(filters),
    getStayFilterOptions(),
    getSession(),
  ]);
  const favoriteIds = session ? await getFavoriteIds(session.user.id) : [];

  return (
    <PageMotion>
      <section data-chapter="obsidian" className="px-6 pt-40 pb-24 lg:px-12 lg:pt-48 lg:pb-32">
        <p className={`text-sm ${tone.muted}`}>
          {options.totalStays} stays in {options.destinations.length} destinations
        </p>
        <h1
          data-split="load"
          className={`${DISPLAY} invisible mt-6 max-w-4xl text-5xl leading-[1.02] font-medium sm:text-7xl lg:text-8xl`}
        >
          Places chosen one at a time, for how you like to travel.
        </h1>
        <p className={`mt-8 max-w-xl text-lg leading-relaxed ${tone.muted}`}>
          Every stay is a small house, hotel or retreat with a point of view. Filter by what matters
          and your dates will check against live availability.
        </p>
      </section>

      <section data-chapter="stone" className="px-6 pt-20 pb-32 lg:px-12 lg:pt-24">
        <StaysExplorer
          stays={stays}
          options={options}
          initialFilters={filters}
          favoriteIds={favoriteIds}
          signedIn={Boolean(session)}
        />
      </section>
    </PageMotion>
  );
}
