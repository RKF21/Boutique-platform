"use client";

import { useEffect, useEffectEvent, useRef, type KeyboardEvent } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import "@/lib/gsap";

export type Tab = { value: string; label: string; short?: string; count?: number };

function TabLabel({ tab, countClass }: { tab: Tab; countClass: string }) {
  return (
    <>
      <span className="sm:hidden">{tab.short ?? tab.label}</span>
      <span className="hidden sm:inline">{tab.label}</span>
      {tab.count !== undefined && <span className={countClass}>{tab.count}</span>}
    </>
  );
}

type Props = {
  tabs: Tab[];
  value: string;
  onChange: (value: string) => void;
  label: string;
};

/**
 * Sliding pill built with a clipped duplicate row: the overlay row (inverse
 * colours) is revealed through a clip-path rectangle that glides to the active
 * tab. Only clip-path animates (compositor friendly) and text never distorts.
 *
 * The row is as wide as its tabs (`w-max`) and scrolls sideways inside its own
 * wrapper when a phone cannot fit them all, so the border, the tabs and the
 * overlay always share one coordinate space. Keyboard: arrow keys, Home and End
 * move between tabs (automatic activation); only the active tab is in the tab order.
 */
export function TabPill({ tabs, value, onChange, label }: Props) {
  const rowRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const placedOnce = useRef(false);

  // The tab that owns the tab stop. Falls back to the first tab if `value` matches none.
  const activeValue = tabs.some((tab) => tab.value === value) ? value : tabs[0]?.value;

  const place = (animate: boolean) => {
    const row = rowRef.current;
    const overlay = overlayRef.current;
    const button = buttonRefs.current[value];
    if (!row || !overlay || !button) return;

    const left = button.offsetLeft;
    const right = row.clientWidth - left - button.offsetWidth;
    const clipPath = `inset(0px ${right}px 0px ${left}px round 999px)`;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (animate && !reduced) {
      gsap.to(overlay, { clipPath, duration: 0.55, ease: "power3.inOut", overwrite: "auto" });
    } else {
      gsap.set(overlay, { clipPath, opacity: 1 });
    }
  };

  // Slides to the new tab whenever `value` changes (the first run places it without animating).
  useGSAP(
    () => {
      place(placedOnce.current);
      placedOnce.current = true;
    },
    { scope: rowRef, dependencies: [value] },
  );

  // Re-places the pill when the row is resized (fonts loading, counts changing width,
  // rotating a phone). An Effect Event always sees the latest `value` without
  // tearing down and re-creating the observer on every tab change.
  const onResize = useEffectEvent(() => place(false));

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(() => onResize());
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const { key } = event;
    if (key !== "ArrowRight" && key !== "ArrowLeft" && key !== "Home" && key !== "End") return;
    event.preventDefault();

    const current = Math.max(0, tabs.findIndex((tab) => tab.value === activeValue));
    const next =
      key === "Home"
        ? 0
        : key === "End"
          ? tabs.length - 1
          : (current + (key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;

    const target = tabs[next];
    if (!target) return;
    onChange(target.value);
    buttonRefs.current[target.value]?.focus();
  };

  return (
    <div className="max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div
        ref={rowRef}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="relative flex w-max rounded-full border border-[color:color-mix(in_oklab,var(--ink)_16%,transparent)] p-1"
      >
        {tabs.map((tab) => (
          <button
            key={tab.value}
            ref={(el) => {
              buttonRefs.current[tab.value] = el;
            }}
            type="button"
            role="tab"
            aria-selected={tab.value === value}
            tabIndex={tab.value === activeValue ? 0 : -1}
            onClick={() => onChange(tab.value)}
            className="relative z-0 rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[color:var(--bronze)] focus-visible:outline-none sm:px-5"
          >
            <TabLabel tab={tab} countClass="ml-1.5 hidden text-xs opacity-60 sm:inline" />
          </button>
        ))}

        <div
          ref={overlayRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex p-1 opacity-0"
        >
          {tabs.map((tab) => (
            <span
              key={tab.value}
              className="rounded-full bg-[color:var(--ink)] px-3 py-2 text-sm font-medium whitespace-nowrap text-[color:var(--surface)] sm:px-5"
            >
              <TabLabel tab={tab} countClass="ml-1.5 hidden text-xs opacity-70 sm:inline" />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
