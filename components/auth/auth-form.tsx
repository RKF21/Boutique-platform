"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type SyntheticEvent } from "react";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import type { DemoAccount } from "@/lib/demo";
import { signInSchema, signUpSchema } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
    mode: "sign-in" | "sign-up";
    next: string | null;
    demoAccounts: readonly DemoAccount[];
};

type FieldErrors = Partial<Record<"name" | "email" | "password", string>>;

export function AuthForm({ mode, next, demoAccounts }: Props) {
    const router = useRouter();
    const isSignUp = mode === "sign-up";
    const [pending, setPending] = useState<string | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

    const altHref = `${isSignUp ? "/sign-in" : "/sign-up"}${next ? `?next=${encodeURIComponent(next)}` : ""}`;

    function showFieldErrors(error: z.ZodError) {
        const flat = z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
        setFieldErrors({ name: flat.name?.[0], email: flat.email?.[0], password: flat.password?.[0] });
    }

    async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
        event.preventDefault();
        setFormError(null);
        setFieldErrors({});

        const raw = Object.fromEntries(new FormData(event.currentTarget));
        let errorMessage: string | null = null;

        if (isSignUp) {
            const parsed = signUpSchema.safeParse(raw);
            if (!parsed.success) return showFieldErrors(parsed.error);
            setPending("form");
            const { error } = await authClient.signUp.email({
                name: parsed.data.name,
                email: parsed.data.email,
                password: parsed.data.password,
            });
            errorMessage = error ? (error.message ?? "Something went wrong. Please try again.") : null;
        } else {
            const parsed = signInSchema.safeParse(raw);
            if (!parsed.success) return showFieldErrors(parsed.error);
            setPending("form");
            const { error } = await authClient.signIn.email({
                email: parsed.data.email,
                password: parsed.data.password,
            });
            errorMessage = error ? (error.message ?? "Something went wrong. Please try again.") : null;
        }

        if (errorMessage) {
            setFormError(errorMessage);
            setPending(null);
            return;
        }

        router.push(next ?? "/trips");
        router.refresh();
    }

    async function signInDemo(account: DemoAccount) {
        setFormError(null);
        setPending(account.email);
        const { error } = await authClient.signIn.email({ email: account.email, password: account.password });

        if (error) {
            setFormError("Demo account unavailable. Has the database been seeded?");
            setPending(null);
            return;
        }

        router.push(next ?? account.landing);
        router.refresh();
    }

    const busy = pending !== null;

    return (
        <div className="flex min-h-svh items-center justify-center px-6 pb-12 pt-28">
            <div className="w-full max-w-md">
                <p className="text-[0.7rem] uppercase tracking-[0.32em] text-bronze">
                    {isSignUp ? "Create your account" : "Welcome back"}
                </p>
                <h1 className="mt-4 font-display text-5xl font-light leading-none tracking-tight">
                    {isSignUp ? "Begin your collection." : "Sign in to Solenne."}
                </h1>

                <form onSubmit={handleSubmit} className="mt-10 space-y-5" noValidate>
                    {isSignUp ? (
                        <div className="space-y-2">
                            <Label htmlFor="name">Full name</Label>
                            <Input id="name" name="name" autoComplete="name" aria-invalid={Boolean(fieldErrors.name)} />
                            {fieldErrors.name ? <p role="alert" className="text-xs text-destructive">{fieldErrors.name}</p> : null}
                        </div>
                    ) : null}

                    <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input id="email" name="email" type="email" autoComplete="email" aria-invalid={Boolean(fieldErrors.email)} />
                        {fieldErrors.email ? <p role="alert" className="text-xs text-destructive">{fieldErrors.email}</p> : null}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="password">Password</Label>
                        <Input
                            id="password"
                            name="password"
                            type="password"
                            autoComplete={isSignUp ? "new-password" : "current-password"}
                            aria-invalid={Boolean(fieldErrors.password)}
                        />
                        {fieldErrors.password ? <p role="alert" className="text-xs text-destructive">{fieldErrors.password}</p> : null}
                    </div>

                    {formError ? <p role="alert" className="text-sm text-destructive">{formError}</p> : null}

                    <Button type="submit" size="lg" className="w-full" disabled={busy}>
                        {pending === "form" ? "One moment…" : isSignUp ? "Create account" : "Sign in"}
                    </Button>
                </form>

                <p className="mt-6 text-sm text-muted-foreground">
                    {isSignUp ? "Already have an account?" : "New to Solenne?"}{" "}
                    <Link href={altHref} className="text-foreground underline underline-offset-4">
                        {isSignUp ? "Sign in" : "Create an account"}
                    </Link>
                </p>

                {demoAccounts.length > 0 ? (
                    <section className="mt-10 border-t border-border pt-8" aria-label="Demo access">
                        <p className="text-[0.7rem] uppercase tracking-[0.32em] text-muted-foreground">Explore instantly</p>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            {demoAccounts.map((account) => (
                                <Button
                                    key={account.email}
                                    type="button"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() => signInDemo(account)}
                                    className="h-auto flex-col items-start gap-1 whitespace-normal px-4 py-3 text-left"
                                >
                                    <span>{pending === account.email ? "Signing in…" : account.label}</span>
                                    <span className="text-xs font-normal text-muted-foreground">{account.description}</span>
                                </Button>
                            ))}
                        </div>
                    </section>
                ) : null}
            </div>
        </div>
    );
}