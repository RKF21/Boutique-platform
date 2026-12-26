"use client";

import { createContext, useContext, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { useTable } from "@tanstack/react-table";
import { DataTable, TablePager, adminColumnHelper, adminFeatures } from "@/components/admin/table-core";
import { StatusBadge } from "@/components/booking/status-badge";
import { TabPill, type Tab } from "@/components/stays/tab-pill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { updateReservationStatus } from "@/lib/actions/admin";
import { allowedTransitions, STATUS_LABEL } from "@/lib/booking/status";
import type { AdminReservationRow } from "@/lib/data/admin";
import { tone } from "@/lib/design";
import { formatMoneyExact, formatShortDate } from "@/lib/format";
import type { BookingStatus } from "@/generated/prisma/client";

type Notice = { tone: "ok" | "error"; text: string } | null;

type RowActions = {
  busyReference: string | null;
  move: (row: AdminReservationRow, to: BookingStatus) => void;
  askCancel: (row: AdminReservationRow) => void;
};

/**
 * Row buttons need the page's handlers, but columns must be module-level constants so the
 * table does not rebuild its models every render. Context bridges the two.
 */
const ActionsContext = createContext<RowActions | null>(null);

const MOVE_LABEL: Partial<Record<BookingStatus, string>> = {
  CONFIRMED: "Confirm",
  CHECKED_IN: "Check in",
  COMPLETED: "Complete",
};

function RowActionsCell({ row, align = "end" }: { row: AdminReservationRow; align?: "start" | "end" }) {
  const actions = useContext(ActionsContext);
  if (!actions) return null;

  const busy = actions.busyReference === row.reference;
  const allowed = allowedTransitions(row.status);
  const forward = allowed.filter((s) => s !== "CANCELLED");
  const canCancel = allowed.includes("CANCELLED");

  return (
    <div className={`flex flex-wrap items-center gap-2 ${align === "end" ? "justify-end" : "justify-start"}`}>
      {forward.map((to) => (
        <Button
          key={to}
          size="sm"
          className="h-8 px-3"
          disabled={busy}
          onClick={() => actions.move(row, to)}
          aria-label={`${MOVE_LABEL[to] ?? STATUS_LABEL[to]} reservation ${row.reference}`}
        >
          {busy ? "Saving…" : (MOVE_LABEL[to] ?? STATUS_LABEL[to])}
        </Button>
      ))}
      {canCancel ? (
        <Button
          size="sm"
          variant="destructive"
          className="h-8 px-3"
          disabled={busy}
          onClick={() => actions.askCancel(row)}
          aria-label={`Cancel reservation ${row.reference}`}
        >
          Cancel
        </Button>
      ) : null}
      <Link
        href={`/booking/${row.reference}`}
        className="inline-flex h-8 items-center rounded-lg text-sm underline underline-offset-4 hover:opacity-70"
        aria-label={`Open reservation ${row.reference}`}
      >
        Open
      </Link>
    </div>
  );
}

/** Phone view of one reservation. Same data and same actions as the table row. */
function ReservationCard({ row }: { row: AdminReservationRow }) {
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-xs tracking-[0.14em]">{row.reference}</p>
        <StatusBadge status={row.status} />
      </div>
      <div className="min-w-0">
        <p className="font-medium">{row.guestName}</p>
        <p className={`truncate text-xs ${tone.muted}`}>{row.guestEmail}</p>
      </div>
      <div className="text-sm">
        <p>{row.propertyName}</p>
        <p className={tone.muted}>
          {formatShortDate(row.checkIn)} to {formatShortDate(row.checkOut)}, {row.nights} {row.nights === 1 ? "night" : "nights"},{" "}
          {row.guests} {row.guests === 1 ? "guest" : "guests"}
        </p>
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium tabular-nums">{formatMoneyExact(row.totalCents)}</span>
        <span className={`text-xs ${tone.muted}`}>Booked {formatShortDate(row.createdAt.slice(0, 10))}</span>
      </div>
      <RowActionsCell row={row} align="start" />
    </div>
  );
}

const col = adminColumnHelper<AdminReservationRow>();

const columns = col.columns([
  col.accessor("reference", {
    header: "Reference",
    sortFn: "text",
    cell: (ctx) => <span className="font-mono text-xs tracking-[0.14em]">{ctx.getValue()}</span>,
  }),
  // Value is "name email" so one search box matches either; the cell shows them on two lines.
  col.accessor((row) => `${row.guestName} ${row.guestEmail}`, {
    id: "guest",
    header: "Guest",
    sortFn: "text",
    cell: (ctx) => (
      <div className="min-w-0">
        <p className="font-medium">{ctx.row.original.guestName}</p>
        <p className={`truncate text-xs ${tone.muted}`}>{ctx.row.original.guestEmail}</p>
      </div>
    ),
  }),
  col.accessor("propertyName", {
    id: "property",
    header: "Stay",
    sortFn: "text",
    cell: (ctx) => (
      <div>
        <p>{ctx.getValue()}</p>
        <p className={`text-xs ${tone.muted}`}>
          {ctx.row.original.guests} {ctx.row.original.guests === 1 ? "guest" : "guests"}
        </p>
      </div>
    ),
  }),
  // yyyy-mm-dd strings sort chronologically as plain text.
  col.accessor("checkIn", {
    header: "Dates",
    sortFn: "text",
    cell: (ctx) => (
      <div className="whitespace-nowrap">
        <p>
          {formatShortDate(ctx.getValue())} to {formatShortDate(ctx.row.original.checkOut)}
        </p>
        <p className={`text-xs ${tone.muted}`}>
          {ctx.row.original.nights} {ctx.row.original.nights === 1 ? "night" : "nights"}
        </p>
      </div>
    ),
  }),
  col.accessor("totalCents", {
    header: "Total",
    sortFn: "basic",
    cell: (ctx) => <span className="tabular-nums">{formatMoneyExact(ctx.getValue())}</span>,
  }),
  col.accessor("status", {
    header: "Status",
    sortFn: "text",
    filterFn: "equalsString",
    cell: (ctx) => (
      <div className="space-y-1">
        <StatusBadge status={ctx.getValue()} />
        {ctx.getValue() === "PENDING" ? <p className={`text-xs ${tone.muted}`}>Timed hold</p> : null}
      </div>
    ),
  }),
  col.accessor("createdAt", {
    header: "Booked",
    sortFn: "text",
    cell: (ctx) => <span className="whitespace-nowrap">{formatShortDate(ctx.getValue().slice(0, 10))}</span>,
  }),
  col.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    enableSorting: false,
    cell: (ctx) => <RowActionsCell row={ctx.row.original} />,
  }),
]);

const SEARCHABLE = new Set(["reference", "guest", "property"]);

const STATUS_TABS: { value: "ALL" | BookingStatus; label: string; short: string }[] = [
  { value: "ALL", label: "All", short: "All" },
  { value: "PENDING", label: "Pending", short: "Pending" },
  { value: "CONFIRMED", label: "Confirmed", short: "Confirmed" },
  { value: "CHECKED_IN", label: "Checked in", short: "In house" },
  { value: "COMPLETED", label: "Completed", short: "Done" },
  { value: "CANCELLED", label: "Cancelled", short: "Cancelled" },
];

type Props = {
  rows: AdminReservationRow[];
  capped: boolean;
  limit: number;
};

export function ReservationsTable({ rows, capped, limit }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busyReference, setBusyReference] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [cancelTarget, setCancelTarget] = useState<AdminReservationRow | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const table = useTable({
    features: adminFeatures,
    columns,
    data: rows,
    getColumnCanGlobalFilter: (column) => SEARCHABLE.has(column.id),
    globalFilterFn: "includesString",
    initialState: {
      pagination: { pageIndex: 0, pageSize: 10 },
      sorting: [{ id: "createdAt", desc: true }],
    },
  });

  const statusFilter = (table.state.columnFilters.find((f) => f.id === "status")?.value as string | undefined) ?? "ALL";
  const search = (table.state.globalFilter as string | undefined) ?? "";

  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
  const tabs: Tab[] = STATUS_TABS.map((t) => ({
    value: t.value,
    label: t.label,
    short: t.short,
    count: t.value === "ALL" ? rows.length : (counts.get(t.value) ?? 0),
  }));

  const runMove = (row: AdminReservationRow, to: BookingStatus, reason?: string, onDone?: () => void) => {
    setBusyReference(row.reference);
    setNotice(null);
    startTransition(async () => {
      try {
        const result = await updateReservationStatus({ reference: row.reference, to, reason });
        setNotice(
          result.ok
            ? { tone: "ok", text: `${row.reference} is now ${STATUS_LABEL[to].toLowerCase()}.` }
            : { tone: "error", text: result.message },
        );
        onDone?.();
      } catch {
        setNotice({ tone: "error", text: "Could not reach the server. Please try again." });
      } finally {
        setBusyReference(null);
        // Success or not, re-read: a failure usually means the row changed under us.
        router.refresh();
      }
    });
  };

  const actions: RowActions = {
    busyReference,
    move: (row, to) => runMove(row, to),
    askCancel: (row) => {
      setCancelReason("");
      setCancelTarget(row);
    },
  };

  return (
    <ActionsContext.Provider value={actions}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-full overflow-x-auto">
            <TabPill
              tabs={tabs}
              value={statusFilter}
              onChange={(value) => table.getColumn("status")?.setFilterValue(value === "ALL" ? undefined : value)}
              label="Filter reservations by status"
            />
          </div>

          <div className="relative w-full sm:w-72">
            <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-50" />
            <Input
              type="search"
              value={search}
              onChange={(event) => table.setGlobalFilter(event.target.value)}
              placeholder="Search reference, guest or stay"
              aria-label="Search reservations"
              className="h-10 pl-9"
            />
          </div>
        </div>

        {notice ? (
          <p
            role={notice.tone === "error" ? "alert" : "status"}
            className={`rounded-sm border px-4 py-3 text-sm ${
              notice.tone === "error" ? "border-destructive/40 text-destructive" : `${tone.line}`
            }`}
          >
            {notice.text}
          </p>
        ) : null}

        <div>
          <DataTable
            table={table}
            caption="Reservations"
            empty={rows.length === 0 ? "No reservations yet." : "No reservations match these filters."}
            minWidth="min-w-[62rem]"
            renderCard={(item) => <ReservationCard row={item} />}
          />
          <TablePager table={table} noun="reservations" />
          {capped ? (
            <p className={`mt-3 text-xs ${tone.muted}`}>Showing the {limit} most recent reservations.</p>
          ) : null}
        </div>
      </div>

      <Dialog open={cancelTarget !== null} onOpenChange={(open) => (open ? undefined : setCancelTarget(null))}>
        <DialogContent>
          {cancelTarget ? (
            <>
              <DialogHeader>
                <DialogTitle>Cancel {cancelTarget.reference}?</DialogTitle>
                <DialogDescription>
                  {cancelTarget.guestName}&apos;s stay at {cancelTarget.propertyName} ({formatShortDate(cancelTarget.checkIn)} to{" "}
                  {formatShortDate(cancelTarget.checkOut)}) is released and they receive a cancellation email. This cannot be undone.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2">
                <label htmlFor="cancel-reason" className={`text-sm ${tone.muted}`}>
                  Note for the guest (optional)
                </label>
                <Textarea
                  id="cancel-reason"
                  rows={3}
                  maxLength={200}
                  value={cancelReason}
                  onChange={(event) => setCancelReason(event.target.value)}
                  placeholder="Cancelled by the house team"
                />
              </div>

              <DialogFooter>
                <DialogClose render={<Button variant="outline" className="h-10 px-5" />}>Keep reservation</DialogClose>
                <Button
                  variant="destructive"
                  className="h-10 px-5"
                  disabled={busyReference !== null}
                  onClick={() => {
                    const target = cancelTarget;
                    runMove(target, "CANCELLED", cancelReason.trim() || undefined, () => setCancelTarget(null));
                  }}
                >
                  {busyReference ? "Cancelling…" : "Cancel reservation"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </ActionsContext.Provider>
  );
}
