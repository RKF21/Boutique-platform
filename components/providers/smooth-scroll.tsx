"use client";

import "lenis/dist/lenis.css";
import { useEffect, useRef, type ReactNode } from "react";
import { ReactLenis, useLenis, type LenisRef } from "lenis/react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { useReducedMotion } from "@/lib/use-reduced-motion";

function ScrollTriggerSync() {
  // lenis.on('scroll', ScrollTrigger.update)
  useLenis(() => ScrollTrigger.update());
  return null;
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const lenisRef = useRef<LenisRef>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    // GSAP's ticker is the single RAF loop; Lenis rides on it.
    const tick = (time: number) => {
      lenisRef.current?.lenis?.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <ReactLenis
      root
      ref={lenisRef}
      options={{
        lerp: 0.1,
        autoRaf: false,
        syncTouch: !reduced,
        smoothWheel: !reduced,
      }}
    >
      <ScrollTriggerSync />
      {children}
    </ReactLenis>
  );
}