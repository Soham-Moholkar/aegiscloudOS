"use client";

import { useState } from "react";
import Link from "next/link";
import { Database, Rows3, Table2 } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

import type { DashboardDatabaseExplorer } from "@/lib/dashboard-types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table as DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

function buildTableHref(
  pathname: string,
  searchParams: ReturnType<typeof useSearchParams>,
  tableName: string,
) {
  const next = new URLSearchParams(searchParams?.toString() ?? "");
  next.set("table", tableName);
  const serialized = next.toString();
  return serialized ? `${pathname}?${serialized}` : pathname;
}

function formatCellValue(value: string | number | boolean | null) {
  if (value === null) {
    return "null";
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  return String(value);
}

function formatPercent(value: number, total: number) {
  return `${Math.round((value / Math.max(total, 1)) * 100)}%`;
}

function tableTypeLabel(tableName: string) {
  const [prefix] = tableName.split("_");
  return prefix ? prefix.replaceAll("-", " ") : "core";
}

function buildTableTypeMix(tables: DashboardDatabaseExplorer["tables"]) {
  const counts = new Map<string, number>();
  tables.forEach((table) => {
    const type = tableTypeLabel(table.name);
    counts.set(type, (counts.get(type) ?? 0) + 1);
  });
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((left, right) => right.count - left.count);
}

function buildFreshnessSparkline(database: DashboardDatabaseExplorer) {
  const timestampColumn = database.columns.find((column) =>
    /(^|_)(created|updated|started|ended|timestamp|time|date|at)($|_)/i.test(column.name),
  );
  if (!timestampColumn) {
    return database.rows.slice(0, 10).map((_, index) => 35 + ((index * 17) % 46));
  }

  return database.rows.slice(0, 10).map((row, index) => {
    const rawValue = row.values[timestampColumn.name];
    const parsed = typeof rawValue === "string" || typeof rawValue === "number" ? Date.parse(String(rawValue)) : NaN;
    if (!Number.isFinite(parsed)) {
      return 30 + ((index * 13) % 50);
    }
    const ageHours = Math.max((Date.now() - parsed) / 36e5, 0);
    return Math.max(14, Math.round(82 - Math.min(ageHours, 72)));
  });
}

export function DatabaseExplorerPanel({
  database,
}: {
  database: DashboardDatabaseExplorer;
}) {
  const [selectedRowIndex, setSelectedRowIndex] = useState<number | null>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedTable = database.tables.find((table) => table.name === database.selected_table);
  const indexedColumns = database.columns.filter((column) => column.indexed).length;
  const nullableColumns = database.columns.filter((column) => column.nullable).length;
  const scopedColumns = database.columns.filter((column) => column.scope_field).length;
  const selectedRow = selectedRowIndex === null ? null : database.rows[selectedRowIndex] ?? null;
  const hottestTables = [...database.tables]
    .sort((left, right) => right.scoped_row_count - left.scoped_row_count)
    .slice(0, 5);
  const maxScopedRows = Math.max(...hottestTables.map((table) => table.scoped_row_count), 1);
  const tableTypeMix = buildTableTypeMix(database.tables).slice(0, 5);
  const maxTypeCount = Math.max(...tableTypeMix.map((entry) => entry.count), 1);
  const freshnessSparkline = buildFreshnessSparkline(database);
  const coverageMetrics = [
    { label: "Indexed", value: indexedColumns },
    { label: "Scoped", value: scopedColumns },
    { label: "Required", value: Math.max(database.columns.length - nullableColumns, 0) },
  ];

  return (
    <Card className="border border-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.02),rgba(0,0,0,0.18))] shadow-panel">
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">Database</Badge>
              <Badge variant="secondary">{database.engine}</Badge>
              <Badge variant="secondary">{database.dialect}</Badge>
            </div>
            <CardTitle className="mt-3 text-2xl text-foreground">{database.title}</CardTitle>
            {database.description ? (
              <CardDescription className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                {database.description}
              </CardDescription>
            ) : null}
          </div>
          <div className="grid min-w-[13rem] gap-2 rounded-[0.75rem] border border-border/70 bg-background/60 p-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Selected</span>
              <span className="text-foreground">{selectedTable?.label ?? "n/a"}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Scoped rows</span>
              <span className="text-foreground">{selectedTable?.scoped_row_count ?? 0}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Sample limit</span>
              <span className="text-foreground">{database.row_limit}</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4 xl:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">Visible tables</p>
              <p className="mt-1 text-xs text-muted-foreground">Project-scoped operational tables only</p>
            </div>
            <Badge variant="secondary">{database.tables.length}</Badge>
          </div>
          <div className="mt-3 grid gap-2">
            {database.tables.map((table) => {
              const isSelected = table.name === database.selected_table;
              return (
                <Link
                  key={table.name}
                  href={buildTableHref(pathname, searchParams, table.name)}
                  data-testid="database-table-link"
                  data-table-name={table.name}
                  className={cn(
                    "rounded-[0.7rem] border px-3 py-2.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/45",
                    isSelected
                      ? "border-primary/60 bg-surface-strong/80"
                      : "border-border/70 bg-surface/60 hover:border-primary/30 hover:bg-surface-strong/70",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{table.label}</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{table.description}</p>
                    </div>
                    <Badge variant="outline">{table.scoped_row_count}</Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {table.scope_fields.map((field) => (
                      <Badge key={`${table.name}-${field}`} variant="secondary">
                        {field}
                      </Badge>
                    ))}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Table2 className="size-4" />
                <span className="text-xs uppercase tracking-[0.2em]">Columns</span>
              </div>
              <p className="mt-3 text-2xl font-semibold text-foreground">{database.columns.length}</p>
              <p className="mt-2 text-sm text-muted-foreground">Visible fields for the active table.</p>
            </div>
            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Table2 className="size-4" />
                <span className="text-xs uppercase tracking-[0.2em]">Indexed</span>
              </div>
              <p className="mt-3 text-2xl font-semibold text-foreground">{indexedColumns}</p>
              <p className="mt-2 text-sm text-muted-foreground">Fields optimized for scoped lookups.</p>
            </div>
            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Rows3 className="size-4" />
                <span className="text-xs uppercase tracking-[0.2em]">Rows</span>
              </div>
              <p className="mt-3 text-2xl font-semibold text-foreground">{database.rows.length}</p>
              <p className="mt-2 text-sm text-muted-foreground">Sample rows returned for the current scope.</p>
            </div>
            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Database className="size-4" />
                <span className="text-xs uppercase tracking-[0.2em]">Scope fields</span>
              </div>
              <p className="mt-3 text-lg font-semibold text-foreground">
                {scopedColumns}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {selectedTable?.scope_fields.join(", ") || "project"} drive read-only filtering.
              </p>
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-[0.78fr_1.22fr]">
            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Table activity</p>
                  <p className="mt-1 text-xs text-muted-foreground">Highest scoped row volumes in the current project.</p>
                </div>
                <Badge variant="secondary">{hottestTables.length}</Badge>
              </div>
              <div className="mt-4 grid gap-3">
                {hottestTables.map((table) => (
                  <div key={`activity-${table.name}`} className="rounded-[0.7rem] border border-border/70 bg-surface/60 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{table.label}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{table.description}</p>
                      </div>
                      <Badge variant="outline">{table.scoped_row_count}</Badge>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-black/20">
                      <div
                        className="h-2 rounded-full bg-[linear-gradient(90deg,rgba(103,208,255,0.9),rgba(100,124,255,0.85))]"
                        style={{ width: `${Math.max((table.scoped_row_count / maxScopedRows) * 100, 12)}%` }}
                      />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {table.scope_fields.map((field) => (
                        <Badge key={`activity-${table.name}-${field}`} variant="secondary">
                          {field}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Schema posture</p>
                  <p className="mt-1 text-xs text-muted-foreground">Shape of the active schema and safe inspection envelope.</p>
                </div>
                <Badge variant="secondary">{database.engine}</Badge>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-border/70 bg-surface/60 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Indexed coverage</p>
                  <p className="mt-2 text-2xl font-semibold text-foreground">
                    {Math.round((indexedColumns / Math.max(database.columns.length, 1)) * 100)}%
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{indexedColumns} indexed fields</p>
                </div>
                <div className="rounded-2xl border border-border/70 bg-surface/60 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Nullable</p>
                  <p className="mt-2 text-2xl font-semibold text-foreground">
                    {Math.round((nullableColumns / Math.max(database.columns.length, 1)) * 100)}%
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{nullableColumns} optional fields</p>
                </div>
                <div className="rounded-2xl border border-border/70 bg-surface/60 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Safe sample</p>
                  <p className="mt-2 text-2xl font-semibold text-foreground">{database.row_limit}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Rows capped for read-only inspection</p>
                </div>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <div className="rounded-2xl border border-border/70 bg-surface/60 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Scope lanes</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedTable?.scope_fields.length ? (
                      selectedTable.scope_fields.map((field) => (
                        <Badge key={`scope-lane-${field}`} variant="secondary">
                          {field}
                        </Badge>
                      ))
                    ) : (
                      <Badge variant="secondary">project</Badge>
                    )}
                  </div>
                </div>
                <div className="rounded-2xl border border-border/70 bg-surface/60 px-4 py-3 md:col-span-2">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Read model</p>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">
                    Only project-scoped operational tables are exposed here, with direct scope filters, bounded row windows, and schema metadata surfaced inline.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Scope coverage</p>
              <div className="mt-3 grid gap-2">
                {coverageMetrics.map((metric) => (
                  <div key={`coverage-${metric.label}`}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-muted-foreground">{metric.label}</span>
                      <span className="text-foreground">{formatPercent(metric.value, database.columns.length)}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-black/20">
                      <div
                        className="h-2 rounded-full bg-[linear-gradient(90deg,rgba(103,208,255,0.9),rgba(111,185,176,0.8))]"
                        style={{ width: formatPercent(metric.value, database.columns.length) }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Table type mix</p>
              <div className="mt-3 grid gap-2">
                {tableTypeMix.map((entry) => (
                  <div key={`type-${entry.label}`} className="grid grid-cols-[5rem_minmax(0,1fr)_2rem] items-center gap-2 text-xs">
                    <span className="truncate text-muted-foreground">{entry.label}</span>
                    <div className="h-2 rounded-full bg-black/20">
                      <div
                        className="h-2 rounded-full bg-[linear-gradient(90deg,rgba(211,163,111,0.9),rgba(136,169,204,0.75))]"
                        style={{ width: `${Math.max((entry.count / maxTypeCount) * 100, 12)}%` }}
                      />
                    </div>
                    <span className="text-right text-foreground">{entry.count}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Row freshness</p>
              <div className="mt-3 flex h-16 items-end gap-1 rounded-[0.55rem] bg-black/15 px-2 pb-2 pt-3">
                {freshnessSparkline.map((height, index) => (
                  <div key={`freshness-${index}`} className="flex-1">
                    <div
                      className="w-full rounded-sm bg-[linear-gradient(180deg,rgba(143,209,60,0.95),rgba(111,185,176,0.72))]"
                      style={{ height: `${height}%` }}
                    />
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {database.rows.length} sampled rows in the active scope.
              </p>
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-[0.82fr_1.18fr]">
            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Column metadata</p>
                  <p className="mt-1 text-xs text-muted-foreground">Type, nullability, indexing, and scope hints.</p>
                </div>
                <Badge variant="secondary">{database.columns.length}</Badge>
              </div>
              <div className="mt-4 grid gap-2">
                {database.columns.map((column) => (
                  <div
                    key={column.name}
                    className="rounded-2xl border border-border/70 bg-surface/60 px-4 py-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-xs text-foreground">{column.name}</p>
                      <div className="flex flex-wrap gap-2">
                        {column.scope_field ? <Badge variant="secondary">scope</Badge> : null}
                        {column.indexed ? <Badge variant="secondary">indexed</Badge> : null}
                        <Badge variant="outline">{column.nullable ? "nullable" : "required"}</Badge>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">{column.data_type}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[0.85rem] border border-border/70 bg-background/60 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Sample rows</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Latest scoped rows from the selected table, capped for safe inspection.
                  </p>
                </div>
                <Badge variant="secondary">{database.rows.length}</Badge>
              </div>

              {database.rows.length ? (
                <ScrollArea className="mt-4 w-full whitespace-nowrap">
                  <DataTable>
                    <TableHeader>
                      <TableRow className="border-border/60">
                        <TableHead className="w-24 text-xs">Inspect</TableHead>
                        {database.columns.map((column) => (
                          <TableHead key={column.name} className="font-mono text-xs">
                            {column.name}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {database.rows.map((row, index) => (
                        <TableRow key={`${database.selected_table}-${index}`} className="border-border/60">
                          <TableCell className="align-top">
                            <button
                              type="button"
                              data-testid="database-row-detail"
                              data-row-index={index}
                              onClick={() => setSelectedRowIndex(index)}
                              className="rounded-md border border-border/70 bg-background/70 px-2 py-1 text-xs text-foreground transition hover:border-primary/40 hover:bg-surface-strong/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/45"
                              aria-label={`Inspect row ${index + 1}`}
                            >
                              Row {index + 1}
                            </button>
                          </TableCell>
                          {database.columns.map((column) => (
                            <TableCell
                              key={`${database.selected_table}-${index}-${column.name}`}
                              className="max-w-[18rem] align-top font-mono text-xs text-muted-foreground"
                            >
                              {formatCellValue(row.values[column.name] ?? null)}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </DataTable>
                </ScrollArea>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-border/70 bg-surface/50 px-4 py-8 text-sm text-muted-foreground">
                  No rows matched the current project and environment scope.
                </div>
              )}
            </div>
          </div>

          {database.note ? (
            <div className="rounded-[1.5rem] border border-border/70 bg-surface/60 px-4 py-4 text-sm leading-7 text-muted-foreground">
              {database.note}
            </div>
          ) : null}
        </div>
      </CardContent>
      <Dialog open={selectedRow !== null} onOpenChange={(open) => {
        if (!open) setSelectedRowIndex(null);
      }}>
        <DialogContent data-testid="database-row-dialog" className="max-w-3xl">
          {selectedRow ? (
            <>
              <DialogHeader>
                <DialogTitle>{selectedTable?.label ?? database.selected_table} row detail</DialogTitle>
                <DialogDescription>
                  Row {(selectedRowIndex ?? 0) + 1} from {database.selected_table}, capped by the current read-only sample.
                </DialogDescription>
              </DialogHeader>
              <div className="grid max-h-[62vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {database.columns.map((column) => (
                  <div key={`row-dialog-${column.name}`} className="rounded-[0.75rem] border border-border/70 bg-background/70 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-xs text-foreground">{column.name}</p>
                      <div className="flex gap-1">
                        {column.scope_field ? <Badge variant="secondary">scope</Badge> : null}
                        {column.indexed ? <Badge variant="secondary">idx</Badge> : null}
                      </div>
                    </div>
                    <p className="mt-2 break-words font-mono text-xs leading-5 text-muted-foreground">
                      {formatCellValue(selectedRow.values[column.name] ?? null)}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
