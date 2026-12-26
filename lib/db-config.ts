import type { PoolConfig } from "pg";

/**
 * Shared pg pool settings for the app runtime and the seed script.
 * Supabase's pooler presents its own CA, which Node does not trust by default,
 * so certificate verification is relaxed for Supabase hosts only.
 */
export function poolConfig(connectionString: string, max = 5): PoolConfig {
  const isSupabase = connectionString.includes("supabase.");
  return {
    connectionString,
    max,
    ssl: isSupabase ? { rejectUnauthorized: false } : undefined,
  };
}