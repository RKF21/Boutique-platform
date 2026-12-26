"use client";

import { useRef, useState } from "react";
import { ExperienceSheet } from "@/components/admin/experience-sheet";
import { ExperiencesTable, StaysTable } from "@/components/admin/inventory-tables";
import { KpiCards } from "@/components/admin/kpi-cards";
import { PropertySheet } from "@/components/admin/property-sheet";
import { ReservationsTable } from "@/components/admin/reservations-table";
import { TabPill, type Tab } from "@/components/stays/tab-pill";
import { gsap, useGSAP } from "@/lib/gsap";
import type { AdminDashboard, AdminExperience, AdminProperty } from "@/lib/data/admin";
import { tone } from "@/lib/design";

type TabValue = "reservations" | "stays" | "experiences";

/**
 * The operator console: KPIs, then three TanStack tables behind a sliding tab pill.
 * All three panels stay mounted (hidden, not unmounted) so a host's search, sort and page
 * survive switching tabs. Data comes from the server page and refreshes via router.refresh().
 */
export function AdminConsole({ data }: { data: AdminDashboard }) {
  const [tab, setTab] = useState<TabValue>("reservations");
  const [notice, setNotice] = useState<string | null>(null);
  const [propertySheet, setPropertySheet] = useState<{ open: boolean; target: AdminProperty | null }>({
    open: false,
    target: null,
  });
  const [experienceSheet, setExperienceSheet] = useState<{ open: boolean; target: AdminExperience | null }>({
    open: false,
    target: null,
  });

  const panelsRef = useRef<HTMLDivElement>(null);
  const firstRun = useRef(true);

  // Panels open like a frame being drawn (clip-path), never a generic fade.
  useGSAP(
    () => {
      if (firstRun.current) {
        firstRun.current = false;
        return;
      }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const panel = panelsRef.current?.querySelector<HTMLElement>(`[data-panel="${tab}"]`);
      if (!panel) return;
      gsap.fromTo(
        panel,
        { clipPath: "inset(0% 0% 100% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 0.75, ease: "expo.out", clearProps: "clipPath" },
      );
    },
    { scope: panelsRef, dependencies: [tab] },
  );

  const tabs: Tab[] = [
    { value: "reservations", label: "Reservations", short: "Bookings", count: data.reservations.length },
    { value: "stays", label: "Stays", count: data.properties.length },
    { value: "experiences", label: "Experiences", short: "Experiences", count: data.experiences.length },
  ];

  return (
    <div className="space-y-16">
      <KpiCards kpis={data.kpis} />

      <div>
        <div className="mb-8 max-w-full overflow-x-auto">
          <TabPill tabs={tabs} value={tab} onChange={(value) => setTab(value as TabValue)} label="Console section" />
        </div>

        {notice ? (
          <p role="status" className={`mb-6 rounded-sm border px-4 py-3 text-sm ${tone.line}`}>
            {notice}
          </p>
        ) : null}

        <div ref={panelsRef}>
          <div data-panel="reservations" hidden={tab !== "reservations"}>
            <ReservationsTable rows={data.reservations} capped={data.reservationsCapped} limit={data.reservationLimit} />
          </div>

          <div data-panel="stays" hidden={tab !== "stays"}>
            <StaysTable
              rows={data.properties}
              onCreate={() => setPropertySheet({ open: true, target: null })}
              onEdit={(row) => setPropertySheet({ open: true, target: row })}
            />
          </div>

          <div data-panel="experiences" hidden={tab !== "experiences"}>
            <ExperiencesTable
              rows={data.experiences}
              onCreate={() => setExperienceSheet({ open: true, target: null })}
              onEdit={(row) => setExperienceSheet({ open: true, target: row })}
            />
          </div>
        </div>
      </div>

      <PropertySheet
        open={propertySheet.open}
        onOpenChange={(open) => setPropertySheet((s) => ({ ...s, open }))}
        property={propertySheet.target}
        experiences={data.experiences}
        onSaved={setNotice}
      />
      <ExperienceSheet
        open={experienceSheet.open}
        onOpenChange={(open) => setExperienceSheet((s) => ({ ...s, open }))}
        experience={experienceSheet.target}
        properties={data.properties}
        onSaved={setNotice}
      />
    </div>
  );
}
