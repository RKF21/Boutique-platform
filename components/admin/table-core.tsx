"use client";

import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_equalsString,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  type ReactTable,
  type RowData,
} from "@tanstack/react-table";
import type { ReactNode } from "react";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";
import { tone } from "@/lib/design";

/**
 * One feature set for every operator table (reservations, stays, experiences).
 * TanStack Table v9 is explicit about what a table can do: each feature and each row-model
 * slot is registered here ONCE, at module scope, so the objects are stable between renders
 * (a fresh features/columns object per render would rebuild every row model each time).
 * Order matters: a feature must be registered before the row-model slot that depends on it.
 */
export const adminFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString, equalsString: filterFn_equalsString },
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, basic: sortFn_basic },
});

export type AdminFeatures = typeof adminFeatures;
export type AdminTable<TData extends RowData> = ReactTable<AdminFeatures, TData>;

export function adminColumnHelper<TData extends RowData>() {
  return createColumnHelper<AdminFeatures, TData>();
}

type DataTableProps<TData extends RowData> = {
  table: AdminTable<TData>;
  /** Shown when the filtered result is empty. */
  empty: string;
  /** Tailwind min-width so the table scrolls sideways inside its own box on phones. */
  minWidth?: string;
  caption: string;
  /**
   * Phones: when given, rows render as stacked cards below 768px and the wide table is hidden,
   * so nobody has to scroll sideways. The same TanStack rows drive both views.
   */
  renderCard?: (item: TData) => ReactNode;
};

/** Sorting for the card view, where there are no clickable column headers. */
function MobileSort<TData extends RowData>({ table }: { table: AdminTable<TData> }) {
  const sortable = table
    .getAllLeafColumns()
    .filter((column) => column.getCanSort() && typeof column.columnDef.header === "string");
  const current = table.state.sorting[0];
  const value = current ? `${current.id}:${current.desc ? "desc" : "asc"}` : "";

  return (
    <label className="block md:hidden">
      <span className="sr-only">Sort by</span>
      <NativeSelect
        value={value}
        onChange={(event) => {
          const [id, direction] = event.target.value.split(":");
          if (id) table.setSorting([{ id, desc: direction === "desc" }]);
        }}
      >
        {sortable.flatMap((column) => {
          const label = column.columnDef.header as string;
          return [
            <option key={`${column.id}:asc`} value={`${column.id}:asc`}>
              Sort: {label}, ascending
            </option>,
            <option key={`${column.id}:desc`} value={`${column.id}:desc`}>
              Sort: {label}, descending
            </option>,
          ];
        })}
      </NativeSelect>
    </label>
  );
}

export function DataTable<TData extends RowData>({
  table,
  empty,
  minWidth = "min-w-[52rem]",
  caption,
  renderCard,
}: DataTableProps<TData>) {
  const rows = table.getRowModel().rows;

  return (
    <>
      {renderCard ? (
        <div className="md:hidden">
          <MobileSort table={table} />
          {rows.length === 0 ? (
            <p className={`mt-4 rounded-sm border px-4 py-10 text-center text-sm ${tone.line} ${tone.muted}`}>{empty}</p>
          ) : (
            <ul className={`mt-4 divide-y rounded-sm border ${tone.line} divide-[color:color-mix(in_oklab,var(--ink)_14%,transparent)]`}>
              {rows.map((row) => (
                <li key={row.id} className="p-4">
                  {renderCard(row.original)}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

    <div className={`relative overflow-x-auto rounded-sm border ${tone.line} ${renderCard ? "hidden md:block" : ""}`}>
      <table className={`w-full ${minWidth} border-collapse text-left text-sm`}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id} className={`border-b ${tone.line} ${tone.wash}`}>
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted();
                const canSort = header.column.getCanSort();
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : canSort ? "none" : undefined}
                    className="px-4 py-3 font-medium whitespace-nowrap"
                  >
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1.5 rounded-sm focus-visible:ring-2 focus-visible:ring-[color:var(--bronze)] focus-visible:outline-none"
                      >
                        <table.FlexRender header={header} />
                        {sorted === "asc" ? (
                          <ArrowUpIcon aria-hidden="true" className="size-3.5" />
                        ) : sorted === "desc" ? (
                          <ArrowDownIcon aria-hidden="true" className="size-3.5" />
                        ) : (
                          <ChevronsUpDownIcon aria-hidden="true" className="size-3.5 opacity-40" />
                        )}
                      </button>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={table.getAllLeafColumns().length} className={`px-4 py-14 text-center ${tone.muted}`}>
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id} className={`border-b align-top last:border-b-0 ${tone.line}`}>
                {row.getAllCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-4">
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
    </>
  );
}

const PAGE_SIZES = [10, 25, 50] as const;

export function TablePager<TData extends RowData>({ table, noun }: { table: AdminTable<TData>; noun: string }) {
  const { pageIndex, pageSize } = table.state.pagination;
  const total = table.getFilteredRowModel().rows.length;
  const from = total === 0 ? 0 : pageIndex * pageSize + 1;
  const to = Math.min(total, (pageIndex + 1) * pageSize);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-sm">
      <p className={tone.muted} aria-live="polite">
        {total === 0 ? `No ${noun}` : `${from}–${to} of ${total} ${noun}`}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <label className={`flex items-center gap-2 ${tone.muted}`}>
          Rows
          <select
            value={pageSize}
            onChange={(event) => table.setPageSize(Number(event.target.value))}
            className={`h-9 border-b ${tone.lineStrong} bg-transparent pr-1 text-[color:var(--ink)] focus-visible:outline-none [&>option]:bg-[color:var(--surface)] [&>option]:text-[color:var(--ink)]`}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-9 px-3" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
            Previous
          </Button>
          <span className={`px-1 tabular-nums ${tone.muted}`}>
            {Math.min(pageIndex + 1, Math.max(1, table.getPageCount()))} / {Math.max(1, table.getPageCount())}
          </span>
          <Button variant="outline" size="sm" className="h-9 px-3" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
