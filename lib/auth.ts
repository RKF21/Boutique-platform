import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";

/**
 * Origins allowed to submit auth requests. BETTER_AUTH_URL is always trusted. On Vercel the
 * deployment's own hostnames are added too (exact matches, never a wildcard), so opening the
 * *.vercel.app alias or a preview URL does not fail sign-in with "Invalid origin".
 */
function trustedOrigins(): string[] {
  const origins = new Set<string>([new URL(env.BETTER_AUTH_URL).origin]);
  for (const host of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (host) origins.add(`https://${host}`);
  }
  return [...origins];
}

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: trustedOrigins(),
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: false,
  },
  user: {
    additionalFields: {
      // input:false -> a client can NEVER set its own role at sign-up.
      role: { type: "string", required: false, defaultValue: "GUEST", input: false },
    },
  },
  // MUST stay last so Server Actions can write session cookies.
  plugins: [nextCookies()],
});