/** Only allow same-site relative paths (blocks open-redirects like //evil.com). */
export function safeNextPath(value: string | null | undefined, fallback = "/trips"): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}