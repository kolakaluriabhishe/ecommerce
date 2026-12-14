"use client";

import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
} from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface DataColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  cell: (row: T) => ReactNode;
  csvValue?: (row: T) => string;
}

export interface DataTableProps<T> {
  rows: T[];
  columns: DataColumn<T>[];
  getRowId: (row: T) => string;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
  search?: string;
  onSearchChange?: (value: string) => void;
  sortKey?: string;
  sortDir?: "asc" | "desc";
  onSortChange?: (key: string) => void;
  exportFilename?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  loading?: boolean;
}

export function DataTable<T>({
  rows,
  columns,
  getRowId,
  page,
  pageSize,
  total,
  onPageChange,
  search,
  onSearchChange,
  sortKey,
  sortDir,
  onSortChange,
  exportFilename,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or search query.",
  loading = false,
}: DataTableProps<T>) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function handleExportCsv() {
    if (!exportFilename) return;
    const headers = columns.map((c) => `"${c.header.replaceAll('"', '""')}"`);
    const lines = rows.map((row) =>
      columns
        .map((c) => {
          const val = c.csvValue ? c.csvValue(row) : "";
          return `"${val.replaceAll('"', '""')}"`;
        })
        .join(","),
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = exportFilename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      {onSearchChange || exportFilename ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {onSearchChange ? (
            <div className="relative w-full max-w-xs">
              <Search className="text-fg-muted pointer-events-none absolute top-2.5 left-3 h-4 w-4" />
              <Input
                value={search ?? ""}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Filter records..."
                className="pl-9"
                aria-label="Filter table records"
              />
            </div>
          ) : (
            <div />
          )}
          {exportFilename && rows.length > 0 ? (
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <div className="border-border bg-surface text-fg-muted rounded-xl border p-8 text-center text-sm">
          Loading records...
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="border-border bg-surface overflow-x-auto rounded-xl border">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-border bg-surface-muted/60 text-fg-muted border-b text-xs font-semibold tracking-wide uppercase">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} className="px-4 py-3 whitespace-nowrap">
                    {col.sortable && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => onSortChange(col.key)}
                        className="hover:text-fg inline-flex items-center gap-1"
                      >
                        <span>{col.header}</span>
                        <ArrowDownUp className="h-3.5 w-3.5" />
                        {sortKey === col.key ? (
                          <span className="sr-only">
                            sorted {sortDir ?? "asc"}
                          </span>
                        ) : null}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {rows.map((row) => (
                <tr key={getRowId(row)} className="hover:bg-surface-muted/40">
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3 align-middle">
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="text-fg-muted flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>
          Page {page} of {totalPages} ({total.toLocaleString("en-IN")} items)
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
