"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import "@/lib/gsap";
import { bindChapters, bindReveals } from "@/lib/motion";

/**
 * Wrap a page body. Gives its descendants chapter theming ([data-chapter]),
 * masked headline reveals ([data-split]), clip-path frames ([data-clip]) and
 * parallax ([data-parallax]). Motion is skipped under prefers-reduced-motion,
 * but chapter colours still switch (instantly).
 */
export function PageMotion({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          full: "(prefers-reduced-motion: no-preference)",
          reduced: "(prefers-reduced-motion: reduce)",
        },
        (ctx) => {
          const animate = Boolean(ctx.conditions?.full);
          bindReveals(root, animate);
          return bindChapters(root, animate);
        },
      );
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
