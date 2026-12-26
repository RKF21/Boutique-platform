import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { env } from "@/lib/env";
import { safeNextPath } from "@/lib/redirect";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next: rawNext } = await searchParams;
  const next = rawNext ? safeNextPath(rawNext) : null;

  if (await getSession()) redirect(next ?? "/trips");

  return (
    <AuthForm mode="sign-in" next={next} demoAccounts={env.DEMO_LOGINS === "true" ? DEMO_ACCOUNTS : []} />
  );
}