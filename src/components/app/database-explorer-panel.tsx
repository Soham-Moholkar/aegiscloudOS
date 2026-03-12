"use client";

import Link from "next/link";
import { Database, Rows3, Table2 } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

import type { DashboardDatabaseExplorer } from "@/lib/dashboard-types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

export function DatabaseExplorerPanel({
  database,
}: {
  database: DashboardDatabaseExplorer;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedTable = database.tables.find((table) => table.name === database.selected_table);

  return (
    <Card className="border border-border/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.02),rgba(0,0,0,0.18))] shadow-panel">
      <CardHeader className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">Database</Badge>
              <Badge variant="secondary">{database.engine}</Badge>
              <Badge variant="secondary">{database.dialect}</Badge>
            </div>
            <CardTitle className="mt-4 text-2xl text-foreground">{database.title}</CardTitle>
            {database.description ? (
              <CardDescription className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
                {database.description}
              </CardDescription>
            ) : null}
          </div>
          <div className="grid min-w-[13rem] gap-2 rounded-[1.5rem] border border-border/70 bg-background/60 p-4 text-sm">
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
      <CardContent className="grid gap-6 xl:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="rounded-[1.75rem] border border-border/70 bg-background/60 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">Visible tables</p>
              <p className="mt-1 text-xs text-muted-foreground">Project-scoped operational tables only</p>
            </div>
            <Badge variant="secondary">{database.tables.length}</Badge>
          </div>
          <div className="mt-4 grid gap-2">
            {database.tables.map((table) => {
              const isSelected = table.name === database.selected_table;
              return (
                <Link
                  key={table.name}
                  href={buildTableHref(pathname, searchParams, table.name)}
                  className={cn(
                    "rounded-2xl border px-3 py-3 transition",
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

        <div className="grid gap-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-[1.5rem] border border-border/70 bg-background/60 p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Table2 className="size-4" />
                <span className="text-xs uppercase tracking-[0.2em]">Columns</span>
              </div>
              <p className="mt-3 text-2xl font-semibold text-foreground">{database.columns.length}</p>
              <p className="mt-2 text-sm text-muted-foreground">Visible fields for the active table.</p>
            </div>
            <div className="rounded-[1.5rem] border border-border/70 bg-background/60 p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Rows3 className="size-4" />
                <span className="text-xs uppercase tracking-[0.2em]">Rows</span>
              </div>
              <p className="mt-3 text-2xl font-semibold text-foreground">{database.rows.length}</p>
              <p className="mt-2 text-sm text-muted-foreground">Sample rows returned for the current scope.</p>
            </div>
            <div className="rounded-[1.5rem] border border-border/70 bg-background/60 p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Database className="size-4" />
                <span className="text-xs uppercase tracking-[0.2em]">Scope</span>
              </div>
              <p className="mt-3 text-lg font-semibold text-foreground">
                {selectedTable?.scope_fields.join(", ") || "project"}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">Applied direct scope columns for read-only filtering.</p>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
            <div className="rounded-[1.75rem] border border-border/70 bg-background/60 p-4">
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

            <div className="rounded-[1.75rem] border border-border/70 bg-background/60 p-4">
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
    </Card>
  );
}
