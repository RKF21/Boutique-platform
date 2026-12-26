"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MenuIcon, XIcon } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button, buttonVariants } from "@/components/ui/button";

const NAV = [
  { href: "/stays", label: "Stays" },
  { href: "/experiences", label: "Experiences" },
] as const;

const LINK = "text-muted-foreground transition-colors hover:text-foreground";
const MOBILE_LINK = "block border-b border-border/60 py-4 font-display text-3xl font-light";

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const isAdmin = session?.user.role === "HOST_ADMIN";
  const current = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined);

  // The phone menu counts as open only on the page it was opened from, so ANY navigation
  // (link, back button, redirect) closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const menuOpen = openOn === pathname;
  const closeMenu = () => setOpenOn(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenOn(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  async function signOut() {
    closeMenu();
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          router.push("/");
          router.refresh();
        },
      },
    });
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-4 px-5 md:px-12">
        <Link
          href="/"
          onClick={closeMenu}
          aria-label="Solenne, home"
          className="flex items-center gap-3 font-display text-lg uppercase tracking-[0.2em] md:text-2xl md:tracking-[0.28em]"
        >
          <svg aria-hidden="true" viewBox="0 0 32 20" className="h-5 w-8 text-bronze md:h-6 md:w-10" fill="currentColor">
            <path d="M5 16a11 11 0 0 1 22 0z" />
            <rect x="1" y="17" width="30" height="1.6" />
          </svg>
          Solenne
        </Link>

        {/* Tablet and desktop: everything in one row. */}
        <nav className="hidden items-center gap-8 text-sm md:flex" aria-label="Primary">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item.href)} className={LINK}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden min-w-[4.5rem] items-center justify-end gap-2 text-sm md:flex">
          {isPending ? null : session ? (
            <>
              <Link href="/trips" className={`px-2 ${LINK}`}>
                Trips
              </Link>
              {isAdmin ? (
                <Link href="/admin" className={`px-2 ${LINK}`}>
                  Admin
                </Link>
              ) : null}
              <Button variant="outline" size="sm" onClick={signOut}>
                Sign out
              </Button>
            </>
          ) : (
            <Link href="/sign-in" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Sign in
            </Link>
          )}
        </div>

        {/* Phones: one menu button instead of five links fighting for 390px. */}
        <button
          type="button"
          className="-mr-2 inline-flex size-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:hidden"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setOpenOn(menuOpen ? null : pathname)}
        >
          {menuOpen ? <XIcon className="size-5" /> : <MenuIcon className="size-5" />}
        </button>
      </div>

      {/* The panel opens like a frame being drawn (clip-path), in the site's motion language. */}
      <div
        id="mobile-nav"
        inert={!menuOpen}
        className={`absolute inset-x-0 top-full overflow-hidden border-b border-border/60 bg-background px-5 transition-[clip-path] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] md:hidden ${menuOpen ? "[clip-path:inset(0_0_0_0)]" : "[clip-path:inset(0_0_100%_0)]"
          }`}
      >
        <nav aria-label="Mobile" className="pt-2 pb-8">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item.href)} onClick={closeMenu} className={MOBILE_LINK}>
              {item.label}
            </Link>
          ))}
          {isPending ? null : session ? (
            <>
              <Link href="/trips" onClick={closeMenu} className={MOBILE_LINK}>
                Trips
              </Link>
              {isAdmin ? (
                <Link href="/admin" onClick={closeMenu} className={MOBILE_LINK}>
                  Admin
                </Link>
              ) : null}
              <Button variant="outline" size="lg" className="mt-6 h-12 w-full" onClick={signOut}>
                Sign out
              </Button>
            </>
          ) : (
            <Link href="/sign-in" onClick={closeMenu} className={`${buttonVariants({ variant: "outline", size: "lg" })} mt-6 h-12 w-full`}>
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
