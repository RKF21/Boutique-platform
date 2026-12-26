/**
 * Pure design constants. Safe to import from Server and Client Components
 * (no gsap, no DOM). The three CSS variables below are the SAME ones that
 * globals.css uses to drive every shadcn token, so animating them on
 * <html> re-themes the header, popovers and every page at once.
 */
export type ChapterName = "obsidian" | "stone" | "forest";

export type ChapterTokens = {
  surface: string;
  ink: string;
  bronze: string;
};

// Always rgba(...) with explicit alpha so GSAP can interpolate between any two chapters.
export const CHAPTERS = {
  obsidian: {
    surface: "rgba(14, 14, 13, 1)", // #0E0E0D
    ink: "rgba(245, 240, 232, 1)", // #F5F0E8
    bronze: "rgba(184, 134, 75, 1)", // #B8864B
  },
  stone: {
    surface: "rgba(243, 239, 234, 1)", // #F3EFEA
    ink: "rgba(26, 24, 22, 1)", // #1A1816
    bronze: "rgba(184, 134, 75, 1)", // #B8864B
  },
  forest: {
    surface: "rgba(19, 26, 24, 1)", // #131A18
    ink: "rgba(232, 236, 229, 1)",
    bronze: "rgba(207, 178, 112, 1)", // soft gold
  },
} as const satisfies Record<ChapterName, ChapterTokens>;

/**
 * Display typeface utility. If your Day 1 @theme names the Cormorant token
 * differently (for example `font-display`), change it here once.
 */
export const DISPLAY = "font-display";

/** Tone helpers derived from the live --ink / --surface variables. */
export const tone = {
  muted: "text-[color:color-mix(in_oklab,var(--ink)_64%,transparent)]",
  faint: "text-[color:color-mix(in_oklab,var(--ink)_46%,transparent)]",
  line: "border-[color:color-mix(in_oklab,var(--ink)_16%,transparent)]",
  lineStrong: "border-[color:color-mix(in_oklab,var(--ink)_34%,transparent)]",
  wash: "bg-[color:color-mix(in_oklab,var(--ink)_6%,transparent)]",
  bronze: "text-[color:var(--bronze)]",
} as const;
