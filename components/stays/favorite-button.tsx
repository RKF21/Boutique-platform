"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { HeartIcon } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { toggleFavorite } from "@/lib/actions/wishlist";

type Props = {
  propertyId: string;
  propertyName: string;
  /** Saved state at render time (read on the server). */
  initial: boolean;
  signedIn: boolean;
  /** overlay = round heart floating on a card image; inline = labelled button. */
  variant?: "overlay" | "inline";
  /** The trips wishlist removes the card, so it re-fetches after a toggle. */
  refreshOnToggle?: boolean;
};

/**
 * Optimistic heart. It flips instantly, asks the server, and rolls back with a visible
 * reason if the server disagrees. Signed-out visitors are sent to sign in and returned here.
 * The server stays the source of truth: toggleFavorite re-checks the session on every click.
 */
export function FavoriteButton({
  propertyId,
  propertyName,
  initial,
  signedIn,
  variant = "overlay",
  refreshOnToggle = false,
}: Props) {
  const router = useRouter();
  const rootRef = useRef<HTMLSpanElement>(null);
  const iconRef = useRef<SVGSVGElement>(null);
  const [saved, setSaved] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const hasMounted = useRef(false);

  // The heart pops whenever it becomes saved (not on first paint, not when it is removed).
  useGSAP(
    () => {
      if (!hasMounted.current) {
        hasMounted.current = true;
        return;
      }
      if (!saved || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.fromTo(iconRef.current, { scale: 0.55 }, { scale: 1, duration: 0.6, ease: "back.out(3)" });
    },
    { scope: rootRef, dependencies: [saved] },
  );

  const onClick = () => {
    if (!signedIn) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.push(`/sign-in?next=${encodeURIComponent(next)}`);
      return;
    }

    const next = !saved;
    setSaved(next);
    setError(null);

    startTransition(async () => {
      try {
        const result = await toggleFavorite({ propertyId });
        if (!result.ok) {
          setSaved(!next);
          setError(result.message);
          return;
        }
        setSaved(result.favorited);
        if (refreshOnToggle) router.refresh();
      } catch {
        setSaved(!next);
        setError("Could not update your wishlist. Please try again.");
      }
    });
  };

  const label = `${saved ? "Remove" : "Save"} ${propertyName} ${saved ? "from" : "to"} your wishlist`;
  const icon = (
    <HeartIcon
      ref={iconRef}
      aria-hidden="true"
      className={`size-[1.1rem] transition-colors ${saved ? "text-[color:var(--bronze)]" : ""}`}
      fill={saved ? "currentColor" : "none"}
    />
  );

  if (variant === "inline") {
    return (
      <span ref={rootRef} className="inline-flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onClick}
          disabled={pending}
          aria-pressed={saved}
          aria-label={label}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-[color:color-mix(in_oklab,var(--ink)_24%,transparent)] px-5 text-sm transition-colors hover:bg-[color:color-mix(in_oklab,var(--ink)_6%,transparent)] focus-visible:ring-2 focus-visible:ring-[color:var(--bronze)] focus-visible:outline-none disabled:opacity-60"
        >
          {icon}
          {saved ? "Saved to wishlist" : "Save to wishlist"}
        </button>
        {error ? (
          <span role="alert" className="text-sm text-destructive">
            {error}
          </span>
        ) : null}
      </span>
    );
  }

  return (
    <span ref={rootRef} className="absolute top-3 right-3 z-10">
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        aria-pressed={saved}
        aria-label={label}
        title={error ?? undefined}
        className="flex size-10 items-center justify-center rounded-full bg-[color:var(--surface)] text-[color:var(--ink)] shadow-sm transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-[color:var(--bronze)] focus-visible:outline-none disabled:opacity-70"
      >
        {icon}
      </button>
      {error ? (
        <span role="alert" className="sr-only">
          {error}
        </span>
      ) : null}
    </span>
  );
}
