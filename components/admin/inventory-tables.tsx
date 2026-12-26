"use client";

import { createContext, useContext, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PlusIcon, SearchIcon } from "lucide-react";
import { useTable } from "@tanstack/react-table";
import { DataTable, TablePager, adminColumnHelper, adminFeatures } from "@/components/admin/table-core";
import { SafeImage } from "@/components/stays/safe-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setExperienceActive, setPropertyActive } from "@/lib/actions/admin";
import type { AdminExperience, AdminProperty } from "@/lib/data/admin";
import { tone } from "@/lib/design";
import { CATEGORY_LABEL, EXPERIENCE_LABEL, formatDuration, formatMoney } from "@/lib/format";

type Notice = { tone: "ok" | "error"; text: string } | null;

type InventoryActions<TRow extends { id: string }> = {
  busyId: string | null;
  edit: (row: TRow) => void;
  toggle: (row: TRow) => void;
};

function Thumb({ src, alt }: { src: string; alt: string }) {
  return (
    <div className={`relative size-14 shrink-0 overflow-hidden rounded-sm ${tone.wash}`}>
      <SafeImage src={src} alt={alt} sizes="56px" className="object-cover" />
    </div>
  );
}

function ActiveBadge({ active, featured }: { active: boolean; featured?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant={active ? "default" : "outline"}>{active ? "Live" : "Hidden"}</Badge>
      {featured ? (
        <Badge variant="outline" className="border-[color:var(--bronze)] text-[color:var(--bronze)]">
          Featured
        </Badge>
      ) : null}
    </div>
  );
}

function Toolbar({
  search,
  onSearch,
  placeholder,
  addLabel,
  onAdd,
  notice,
}: {
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  addLabel: string;
  onAdd: () => void;
  notice: Notice;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-50" />
          <Input
            type="search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="h-10 pl-9"
          />
        </div>
        <Button size="lg" className="h-10 gap-2 px-5" onClick={onAdd}>
          <PlusIcon aria-hidden="true" />
          {addLabel}
        </Button>
      </div>
      {notice ? (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={`rounded-sm border px-4 py-3 text-sm ${notice.tone === "error" ? "border-destructive/40 text-destructive" : tone.line}`}
        >
          {notice.text}
        </p>
      ) : null}
    </>
  );
}

// ─────────────────────────── stays ───────────────────────────

const StayActionsContext = createContext<InventoryActions<AdminProperty> | null>(null);

function StayActionsCell({ row, align = "end" }: { row: AdminProperty; align?: "start" | "end" }) {
  const actions = useContext(StayActionsContext);
  if (!actions) return null;
  const busy = actions.busyId === row.id;
  return (
    <div className={`flex items-center gap-2 ${align === "end" ? "justify-end" : "justify-start"}`}>
      <Button size="sm" variant="outline" className="h-8 px-3" onClick={() => actions.edit(row)} aria-label={`Edit ${row.name}`}>
        Edit
      </Button>
      <Button
        size="sm"
        variant={row.isActive ? "ghost" : "default"}
        className="h-8 px-3"
        disabled={busy}
        onClick={() => actions.toggle(row)}
        aria-label={`${row.isActive ? "Hide" : "Publish"} ${row.name}`}
      >
        {busy ? "Saving…" : row.isActive ? "Hide" : "Publish"}
      </Button>
    </div>
  );
}

function StayCard({ row }: { row: AdminProperty }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Thumb src={row.heroImage} alt="" />
        <div className="min-w-0">
          <p className="font-medium">{row.name}</p>
          <p className={`text-xs ${tone.muted}`}>
            {row.destination}, {row.country}
          </p>
        </div>
      </div>
      <p className="text-sm">
        {CATEGORY_LABEL[row.category]}, {formatMoney(row.nightlyRateCents)} a night, sleeps {row.maxGuests}
      </p>
      <ActiveBadge active={row.isActive} featured={row.isFeatured} />
      <StayActionsCell row={row} align="start" />
    </div>
  );
}

function ExperienceCard({ row }: { row: AdminExperience }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Thumb src={row.image} alt="" />
        <div className="min-w-0">
          <p className="font-medium">{row.title}</p>
          <p className={`text-xs ${tone.muted}`}>{row.destination}</p>
        </div>
      </div>
      <p className="text-sm">
        {EXPERIENCE_LABEL[row.category]}, {formatMoney(row.pricePerGuestCents)} per guest, {formatDuration(row.durationMinutes)}, on{" "}
        {row.propertyIds.length} {row.propertyIds.length === 1 ? "stay" : "stays"}
      </p>
      <ActiveBadge active={row.isActive} />
      <ExperienceActionsCell row={row} align="start" />
    </div>
  );
}

const stayCol = adminColumnHelper<AdminProperty>();

const stayColumns = stayCol.columns([
  stayCol.accessor("name", {
    header: "Stay",
    sortFn: "text",
    cell: (ctx) => (
      <div className="flex items-center gap-3">
        <Thumb src={ctx.row.original.heroImage} alt="" />
        <div className="min-w-0">
          <p className="font-medium">{ctx.getValue()}</p>
          <p className={`text-xs ${tone.muted}`}>
            {ctx.row.original.destination}, {ctx.row.original.country}
          </p>
        </div>
      </div>
    ),
  }),
  stayCol.accessor("category", {
    header: "Type",
    sortFn: "text",
    cell: (ctx) => <span className="whitespace-nowrap">{CATEGORY_LABEL[ctx.getValue()]}</span>,
  }),
  stayCol.accessor("destination", {
    header: "Destination",
    sortFn: "text",
  }),
  stayCol.accessor("nightlyRateCents", {
    header: "Nightly",
    sortFn: "basic",
    cell: (ctx) => <span className="tabular-nums">{formatMoney(ctx.getValue())}</span>,
  }),
  stayCol.accessor("maxGuests", {
    header: "Sleeps",
    sortFn: "basic",
  }),
  stayCol.accessor("isActive", {
    header: "Status",
    sortFn: "basic",
    cell: (ctx) => <ActiveBadge active={ctx.getValue()} featured={ctx.row.original.isFeatured} />,
  }),
  stayCol.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    enableSorting: false,
    cell: (ctx) => <StayActionsCell row={ctx.row.original} />,
  }),
]);

const STAY_SEARCHABLE = new Set(["name", "destination", "category"]);

export function StaysTable({
  rows,
  onEdit,
  onCreate,
}: {
  rows: AdminProperty[];
  onEdit: (row: AdminProperty) => void;
  onCreate: () => void;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const table = useTable({
    features: adminFeatures,
    columns: stayColumns,
    data: rows,
    getColumnCanGlobalFilter: (column) => STAY_SEARCHABLE.has(column.id),
    globalFilterFn: "includesString",
    initialState: { pagination: { pageIndex: 0, pageSize: 10 }, sorting: [{ id: "name", desc: false }] },
  });

  const actions: InventoryActions<AdminProperty> = {
    busyId,
    edit: onEdit,
    toggle: (row) => {
      setBusyId(row.id);
      setNotice(null);
      startTransition(async () => {
        try {
          const result = await setPropertyActive({ id: row.id, isActive: !row.isActive });
          setNotice(
            result.ok
              ? { tone: "ok", text: `${row.name} is now ${row.isActive ? "hidden from guests" : "live"}.` }
              : { tone: "error", text: result.message },
          );
        } catch {
          setNotice({ tone: "error", text: "Could not reach the server. Please try again." });
        } finally {
          setBusyId(null);
          router.refresh();
        }
      });
    },
  };

  return (
    <StayActionsContext.Provider value={actions}>
      <div className="flex flex-col gap-6">
        <Toolbar
          search={(table.state.globalFilter as string | undefined) ?? ""}
          onSearch={(value) => table.setGlobalFilter(value)}
          placeholder="Search stays"
          addLabel="Add stay"
          onAdd={onCreate}
          notice={notice}
        />
        <div>
          <DataTable
            table={table}
            caption="Stays"
            empty="No stays match your search."
            minWidth="min-w-[56rem]"
            renderCard={(item) => <StayCard row={item} />}
          />
          <TablePager table={table} noun="stays" />
        </div>
      </div>
    </StayActionsContext.Provider>
  );
}

// ─────────────────────────── experiences ───────────────────────────

const ExperienceActionsContext = createContext<InventoryActions<AdminExperience> | null>(null);

function ExperienceActionsCell({ row, align = "end" }: { row: AdminExperience; align?: "start" | "end" }) {
  const actions = useContext(ExperienceActionsContext);
  if (!actions) return null;
  const busy = actions.busyId === row.id;
  return (
    <div className={`flex items-center gap-2 ${align === "end" ? "justify-end" : "justify-start"}`}>
      <Button size="sm" variant="outline" className="h-8 px-3" onClick={() => actions.edit(row)} aria-label={`Edit ${row.title}`}>
        Edit
      </Button>
      <Button
        size="sm"
        variant={row.isActive ? "ghost" : "default"}
        className="h-8 px-3"
        disabled={busy}
        onClick={() => actions.toggle(row)}
        aria-label={`${row.isActive ? "Hide" : "Publish"} ${row.title}`}
      >
        {busy ? "Saving…" : row.isActive ? "Hide" : "Publish"}
      </Button>
    </div>
  );
}

const expCol = adminColumnHelper<AdminExperience>();

const experienceColumns = expCol.columns([
  expCol.accessor("title", {
    header: "Experience",
    sortFn: "text",
    cell: (ctx) => (
      <div className="flex items-center gap-3">
        <Thumb src={ctx.row.original.image} alt="" />
        <div className="min-w-0">
          <p className="font-medium">{ctx.getValue()}</p>
          <p className={`text-xs ${tone.muted}`}>{ctx.row.original.destination}</p>
        </div>
      </div>
    ),
  }),
  expCol.accessor("category", {
    header: "Category",
    sortFn: "text",
    cell: (ctx) => EXPERIENCE_LABEL[ctx.getValue()],
  }),
  expCol.accessor("destination", {
    header: "Destination",
    sortFn: "text",
  }),
  expCol.accessor("pricePerGuestCents", {
    header: "Per guest",
    sortFn: "basic",
    cell: (ctx) => <span className="tabular-nums">{formatMoney(ctx.getValue())}</span>,
  }),
  expCol.accessor("durationMinutes", {
    header: "Duration",
    sortFn: "basic",
    cell: (ctx) => <span className="whitespace-nowrap">{formatDuration(ctx.getValue())}</span>,
  }),
  expCol.accessor((row) => row.propertyIds.length, {
    id: "stays",
    header: "On stays",
    sortFn: "basic",
  }),
  expCol.accessor("isActive", {
    header: "Status",
    sortFn: "basic",
    cell: (ctx) => <ActiveBadge active={ctx.getValue()} />,
  }),
  expCol.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    enableSorting: false,
    cell: (ctx) => <ExperienceActionsCell row={ctx.row.original} />,
  }),
]);

const EXPERIENCE_SEARCHABLE = new Set(["title", "destination", "category"]);

export function ExperiencesTable({
  rows,
  onEdit,
  onCreate,
}: {
  rows: AdminExperience[];
  onEdit: (row: AdminExperience) => void;
  onCreate: () => void;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const table = useTable({
    features: adminFeatures,
    columns: experienceColumns,
    data: rows,
    getColumnCanGlobalFilter: (column) => EXPERIENCE_SEARCHABLE.has(column.id),
    globalFilterFn: "includesString",
    initialState: { pagination: { pageIndex: 0, pageSize: 10 }, sorting: [{ id: "title", desc: false }] },
  });

  const actions: InventoryActions<AdminExperience> = {
    busyId,
    edit: onEdit,
    toggle: (row) => {
      setBusyId(row.id);
      setNotice(null);
      startTransition(async () => {
        try {
          const result = await setExperienceActive({ id: row.id, isActive: !row.isActive });
          setNotice(
            result.ok
              ? { tone: "ok", text: `${row.title} is now ${row.isActive ? "hidden from guests" : "live"}.` }
              : { tone: "error", text: result.message },
          );
        } catch {
          setNotice({ tone: "error", text: "Could not reach the server. Please try again." });
        } finally {
          setBusyId(null);
          router.refresh();
        }
      });
    },
  };

  return (
    <ExperienceActionsContext.Provider value={actions}>
      <div className="flex flex-col gap-6">
        <Toolbar
          search={(table.state.globalFilter as string | undefined) ?? ""}
          onSearch={(value) => table.setGlobalFilter(value)}
          placeholder="Search experiences"
          addLabel="Add experience"
          onAdd={onCreate}
          notice={notice}
        />
        <div>
          <DataTable
            table={table}
            caption="Experiences"
            empty="No experiences match your search."
            minWidth="min-w-[58rem]"
            renderCard={(item) => <ExperienceCard row={item} />}
          />
          <TablePager table={table} noun="experiences" />
        </div>
      </div>
    </ExperienceActionsContext.Provider>
  );
}
