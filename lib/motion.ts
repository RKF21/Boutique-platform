import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import "@/lib/gsap"; // one-time plugin registration lives in lib/gsap.ts
import { CHAPTERS, type ChapterName } from "@/lib/design";

/**
 * Both helpers MUST be called inside a useGSAP() / gsap.matchMedia() callback,
 * so everything they create is tracked and reverted automatically.
 */

const ROOT_VARS = ["--surface", "--ink", "--bronze"] as const;

/**
 * Re-themes <html> as the reader moves through [data-chapter] sections.
 * Start-only triggers + position lookup means it reverses correctly in both
 * directions, survives pin-spacing, and is right after a reload mid-page.
 */
export function bindChapters(container: HTMLElement, animate: boolean): () => void {
  const sections = gsap.utils.toArray<HTMLElement>("[data-chapter]", container);
  if (sections.length === 0) return () => undefined;

  const root = document.documentElement;
  const names = sections.map((s) => s.dataset.chapter as ChapterName);
  let current: ChapterName | null = null;

  const apply = (name: ChapterName) => {
    if (name === current || !(name in CHAPTERS)) return;
    current = name;
    const t = CHAPTERS[name];
    const vars = { "--surface": t.surface, "--ink": t.ink, "--bronze": t.bronze };
    if (animate) {
      gsap.to(root, { ...vars, duration: 0.9, ease: "power2.out", overwrite: "auto" });
    } else {
      gsap.set(root, vars);
    }
  };

  const triggers: ScrollTrigger[] = [];

  const sync = () => {
    const y = window.scrollY;
    let active = 0;
    triggers.forEach((t, i) => {
      if (y >= t.start) active = i;
    });
    apply(names[active]!);
  };

  sections.forEach((section) => {
    triggers.push(
      ScrollTrigger.create({
        trigger: section,
        start: "top 55%",
        onToggle: sync,
      }),
    );
  });

  ScrollTrigger.addEventListener("refresh", sync);
  sync();

  return () => {
    ScrollTrigger.removeEventListener("refresh", sync);
    triggers.forEach((t) => t.kill());
    gsap.killTweensOf(root);
    ROOT_VARS.forEach((v) => root.style.removeProperty(v));
  };
}

/**
 * Data-attribute driven reveals (no per-component animation code):
 *   [data-split="load" | "scroll"]  masked line-by-line headline entrance (SplitText)
 *   [data-clip="load" | "scrub"]    architectural clip-path frame reveal
 *   [data-parallax]                 inner image drifts against its frame
 * Elements marked data-split ship with the `invisible` class; we reveal them here
 * so there is never a flash of unsplit text.
 */
export function bindReveals(root: HTMLElement, animate: boolean): void {
  const splits = gsap.utils.toArray<HTMLElement>("[data-split]", root);

  if (!animate) {
    gsap.set(splits, { visibility: "visible" });
    return;
  }

  splits.forEach((el) => {
    gsap.set(el, { visibility: "visible" });
    const onLoad = el.dataset.split === "load";

    SplitText.create(el, {
      type: "lines",
      mask: "lines",
      autoSplit: true,
      onSplit(self) {
        // Reuse the Day 1 .split-line-mask rule (descender padding) on every mask wrapper.
        self.masks.forEach((mask) => mask.classList.add("split-line-mask"));
        return gsap.from(self.lines, {
          yPercent: 115,
          duration: onLoad ? 1.25 : 1,
          ease: "expo.out",
          stagger: 0.09,
          delay: onLoad ? 0.2 : 0,
          scrollTrigger: onLoad
            ? undefined
            : { trigger: el, start: "top 88%", toggleActions: "play none none reverse" },
        });
      },
    });
  });

  gsap.utils.toArray<HTMLElement>("[data-clip]", root).forEach((el) => {
    if (el.dataset.clip === "load") {
      gsap.fromTo(
        el,
        { clipPath: "inset(12% 9% 12% 9%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 1.6, ease: "expo.out", delay: 0.1 },
      );
      return;
    }
    gsap.fromTo(
      el,
      { clipPath: "inset(16% 20% 16% 20%)" },
      {
        clipPath: "inset(0% 0% 0% 0%)",
        ease: "none",
        scrollTrigger: { trigger: el, start: "top 90%", end: "top 35%", scrub: true },
      },
    );
  });

  gsap.utils.toArray<HTMLElement>("[data-parallax]", root).forEach((el) => {
    gsap.fromTo(
      el,
      { yPercent: -7 },
      {
        yPercent: 7,
        ease: "none",
        scrollTrigger: {
          trigger: el.parentElement ?? el,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      },
    );
  });
}
