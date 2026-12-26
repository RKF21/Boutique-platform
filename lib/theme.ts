export const THEMES = {
  obsidian: { surface: "#0E0E0D", ink: "#F5F0E8", bronze: "#B8864B" },
  travertine: { surface: "#F3EFEA", ink: "#1A1816", bronze: "#B8864B" },
  forest: { surface: "#131A18", ink: "#EEEADF", bronze: "#C9B27C" },
} as const;

export type ThemeName = keyof typeof THEMES;

export function themeVars(name: ThemeName) {
  const t = THEMES[name];
  return { "--surface": t.surface, "--ink": t.ink, "--bronze": t.bronze };
}