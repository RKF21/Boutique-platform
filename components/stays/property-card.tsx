"use client";

import Link from "next/link";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import "@/lib/gsap";
import type { StayCard } from "@/lib/data/properties";
import { CATEGORY_LABEL, formatMoney, formatRating } from "@/lib/format";
import { DISPLAY, tone } from "@/lib/design";
import { SafeImage } from "@/components/stays/safe-image";
import { FavoriteButton } from "@/components/stays/favorite-button";

type Props = {
  stay: StayCard;
  href: string;
  compact: boolean;
  hidden: boolean;
  nights?: number;
  preload?: boolean;
  /** Whether the signed-in guest has saved this stay (read on the server). */
  favorited?: boolean;
  signedIn?: boolean;
};

export function PropertyCard({
  stay,
  href,
  compact,
  hidden,
  nights,
  preload,
  favorited = false,
  signedIn = false,
}: Props) {
  const articleRef = useRef<HTMLElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const finePointer = useRef(false);

  const { contextSafe } = useGSAP({ scope: articleRef });

  // Wrapped when the event fires, not while rendering, so every tween is still registered in
  // this component's GSAP context (reverted on unmount) without touching refs during render.
  const run = (fn: () => void) => contextSafe(fn)();

  const canMove = () => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    finePointer.current = mq.matches && !reduced;
    return finePointer.current;
  };

  const onEnter = () =>
    run(() => {
      if (!canMove()) return;
      gsap.to(innerRef.current, { scale: 1.07, duration: 1, ease: "power3.out" });
    });

  const onMove = (event: React.PointerEvent<HTMLDivElement>) =>
    run(() => {
      if (!finePointer.current || event.pointerType !== "mouse") return;
      const rect = event.currentTarget.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      gsap.to(innerRef.current, {
        x: px * 18,
        y: py * 18,
        duration: 0.8,
        ease: "power3.out",
        overwrite: "auto",
      });
    });

  const onLeave = () =>
    run(() => {
      gsap.to(innerRef.current, { x: 0, y: 0, scale: 1, duration: 0.9, ease: "power3.out" });
    });

  const rating = stay.ratingCount > 0 ? formatRating(stay.ratingAvg) : null;

  return (
    <article ref={articleRef} data-flip-id={stay.id} className={hidden ? "relative hidden" : "relative"}>
      <Link
        href={href}
        className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--bronze)]"
        aria-label={`${stay.name}, ${stay.destination}, ${stay.country}`}
      >
        <div
          className={`relative overflow-hidden rounded-sm ${tone.wash} ${
            compact ? "aspect-[4/5]" : "aspect-[5/6]"
          }`}
          onPointerEnter={onEnter}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
        >
          <div ref={innerRef} className="absolute inset-0 will-change-transform">
            <SafeImage
              src={stay.heroImage}
              alt={`${stay.name} in ${stay.destination}`}
              sizes={
                compact
                  ? "(min-width: 1024px) 25vw, 50vw"
                  : "(min-width: 768px) 50vw, 100vw"
              }
              preload={preload}
              className="object-cover"
            />
          </div>
          <span className="absolute top-3 left-3 rounded-full bg-[color:var(--surface)] px-3 py-1 text-xs font-medium text-[color:var(--ink)]">
            {CATEGORY_LABEL[stay.category]}
          </span>
        </div>

        <div className={compact ? "mt-3" : "mt-5"}>
          <div className="flex items-baseline justify-between gap-4">
            <h3
              className={`${DISPLAY} leading-tight ${compact ? "text-xl" : "text-3xl"} font-medium`}
            >
              {stay.name}
            </h3>
            {rating && (
              <span className="shrink-0 text-sm" aria-label={`Rated ${rating} out of 5`}>
                ★ {rating}
              </span>
            )}
          </div>
          <p className={`mt-1 text-sm ${tone.muted}`}>
            {stay.destination}, {stay.country}
          </p>
          {!compact && (
            <p className={`mt-3 max-w-prose text-[0.95rem] leading-relaxed ${tone.muted}`}>
              {stay.tagline}
            </p>
          )}
          <p className="mt-3 text-sm">
            <span className="font-medium">{formatMoney(stay.nightlyRateCents)}</span>
            <span className={tone.muted}> a night</span>
            {nights ? (
              <span className={tone.muted}>
                , {formatMoney(stay.nightlyRateCents * nights)} for {nights}{" "}
                {nights === 1 ? "night" : "nights"}
              </span>
            ) : null}
          </p>
          {!compact && (
            <p className={`mt-1 text-sm ${tone.faint}`}>
              Sleeps {stay.maxGuests}, {stay.bedrooms} {stay.bedrooms === 1 ? "bedroom" : "bedrooms"}
            </p>
          )}
        </div>
      </Link>
      {/* Sibling of the link, never a child: a button inside an anchor is invalid and steals clicks. */}
      <FavoriteButton propertyId={stay.id} propertyName={stay.name} initial={favorited} signedIn={signedIn} />
    </article>
  );
}
