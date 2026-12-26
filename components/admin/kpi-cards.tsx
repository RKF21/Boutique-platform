"use client";

import { useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import type { AdminKpis } from "@/lib/data/admin";
import { DISPLAY, tone } from "@/lib/design";
import { formatMoney } from "@/lib/format";

type Kpi = {
  label: string;
  value: number;
  format: (n: number) => string;
  note: string;
  /** Long values take the full row on phones so they can never spill into the next card. */
  wide?: boolean;
};

function KpiCard({ kpi, index }: { kpi: Kpi; index: number }) {
  const rootRef = useRef<HTMLDivElement>(null);
  // Rendered at its final value, so the server HTML, no-JS and reduced-motion users all see
  // the truth. The count-up only decorates it after hydration.
  const [shown, setShown] = useState(kpi.value);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setShown(kpi.value);
        return;
      }
      const counter = { v: 0 };
      setShown(0);
      gsap.to(counter, {
        v: kpi.value,
        duration: 1.5,
        delay: 0.15 + index * 0.08,
        ease: "power3.out",
        onUpdate: () => setShown(Math.round(counter.v)),
      });
    },
    { scope: rootRef, dependencies: [kpi.value, index] },
  );

  return (
    <div ref={rootRef} className={`min-w-0 border-t pt-5 ${tone.line} ${kpi.wide ? "col-span-2 sm:col-span-1" : ""}`}>
      <p className={`text-sm ${tone.muted}`}>{kpi.label}</p>
      <p className={`${DISPLAY} mt-2 text-4xl leading-none font-medium whitespace-nowrap tabular-nums lining-nums sm:text-5xl xl:text-6xl`}>{kpi.format(shown)}</p>
      <p className={`mt-3 text-xs leading-relaxed ${tone.muted}`}>{kpi.note}</p>
    </div>
  );
}

export function KpiCards({ kpis }: { kpis: AdminKpis }) {
  const items: Kpi[] = [
    {
      label: "Total revenue",
      value: Math.round(kpis.revenueCents / 100),
      format: (n) => formatMoney(n * 100),
      wide: true,
      note: "Confirmed, in-house and completed stays. Holds and cancellations are excluded.",
    },
    {
      label: "Active bookings",
      value: kpis.activeBookings,
      format: (n) => String(n),
      note: "Pending holds, confirmed and in-house reservations.",
    },
    {
      label: "Occupancy, next 30 days",
      value: kpis.occupancyPct,
      format: (n) => `${n}%`,
      note: `${kpis.confirmedRatePct}% of decided reservations were confirmed.`,
    },
    {
      label: "Total properties",
      value: kpis.totalProperties,
      format: (n) => String(n),
      note: `${kpis.liveProperties} live, ${kpis.totalExperiences} experiences on offer.`,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4 lg:gap-x-10">
      {items.map((kpi, index) => (
        <KpiCard key={kpi.label} kpi={kpi} index={index} />
      ))}
    </div>
  );
}
