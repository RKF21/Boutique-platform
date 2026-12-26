import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export type AppSession = NonNullable<Awaited<ReturnType<typeof getSession>>>;

export class AuthorizationError extends Error {
  constructor(public readonly code: "UNAUTHENTICATED" | "FORBIDDEN") {
    super(code);
    this.name = "AuthorizationError";
  }
}

/** Pages: redirects to sign-in, remembering where the visitor was heading. */
export async function requireUser(nextPath: string): Promise<AppSession> {
  const session = await getSession();
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(nextPath)}`);
  return session;
}

/** Pages: HOST_ADMIN only. Guests are sent back to their trips. */
export async function requireAdmin(nextPath: string): Promise<AppSession> {
  const session = await requireUser(nextPath);
  if (session.user.role !== "HOST_ADMIN") redirect("/trips");
  return session;
}

/** Server Actions / Route Handlers: throw instead of redirecting. */
export async function assertUser(): Promise<AppSession> {
  const session = await getSession();
  if (!session) throw new AuthorizationError("UNAUTHENTICATED");
  return session;
}

export async function assertAdmin(): Promise<AppSession> {
  const session = await assertUser();
  if (session.user.role !== "HOST_ADMIN") throw new AuthorizationError("FORBIDDEN");
  return session;
}