"use client";

import * as React from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, FileDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProfileName, ProfileSheet } from "@/components/app/report-profile";
import { StatusBadge } from "@/components/app/ui-bits";
import { Spin } from "@/components/app/loaders";
import { date, dateTime, money, titleCase } from "@/lib/format";
import { downloadPdf } from "@/lib/pdf";
import type { ReportColumn, ReportRow, ReportTableData } from "@/lib/types";
import { cn } from "@/lib/utils";

const PAGE = 10;
/** Money columns that add up to something meaningful. */
const SUMMED = new Set(["amount", "paid", "owed", "revenue", "approved", "difference", "expenses", "cash", "telebirr", "cbe", "other", "net"]);

const blank = (v: unknown) => v === null || v === undefined || v === "";
const numeric = (c: ReportColumn) => c.kind === "number" || c.kind === "money" || c.kind === "percent";

function text(c: ReportColumn, v: ReportRow[string]): string {
  if (blank(v)) return "—";
  if (c.kind === "money") return money(v);
  if (c.kind === "date") return date(String(v));
  if (c.kind === "datetime") return dateTime(String(v).slice(0, 16));
  if (c.kind === "percent") return `${v}%`;
  return String(v);
}

function Cell({ column, value, first }: { column: ReportColumn; value: ReportRow[string]; first: boolean }) {
  if (column.kind === "status" && !blank(value)) return <StatusBadge status={String(value)} />;
  if (column.kind === "percent" && !blank(value))
    return (
      <span className="flex items-center justify-end gap-2">
        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
          <span className="block h-full rounded-full bg-[var(--tile)]" style={{ width: `${Math.min(100, Number(value))}%` }} />
        </span>
        {value}%
      </span>
    );
  return <span className={cn(blank(value) && "text-muted-foreground", first && "font-semibold")}>{text(column, value)}</span>;
}

/** Roughly what a column needs before its text becomes unreadable. */
const WIDTH: Record<ReportColumn["kind"], number> = { text: 120, number: 92, money: 128, date: 104, datetime: 124, status: 104, percent: 128 };

/** The column that says whose row it is, wherever it sits; otherwise the first one. */
function leadOf(columns: ReportColumn[]) {
  return Math.max(0, columns.findIndex((c) => ["name", "member", "payer"].includes(c.key)));
}

/** The columns that fit in `width`: the first and the name, then status and money, then the others in order. */
function fit(columns: ReportColumn[], width: number) {
  const lead = leadOf(columns);
  const rank = (c: ReportColumn, i: number) => (i === lead ? 0 : i === 0 ? 0.5 : c.kind === "status" ? 1 : c.kind === "money" ? 2 : 3);
  const order = columns.map((c, i) => i).sort((a, b) => rank(columns[a], a) - rank(columns[b], b) || a - b);
  const keep = new Set<number>();
  let used = 0;
  for (const i of order) {
    const heading = Math.max(...columns[i].label.split(" ").map((w) => w.length)) * 9.5 + 38; // headings only break between words
    used += Math.max(i === lead ? 180 : WIDTH[columns[i].kind], heading);
    if (used > width && keep.size >= 2) break;
    keep.add(i);
  }
  return { shown: columns.filter((_, i) => keep.has(i)), cut: keep.size < columns.length };
}

function useWidth() {
  const ref = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(900);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.clientWidth) setWidth(el.clientWidth); // measured before the first paint
    const seen = new ResizeObserver(([entry]) => entry.contentRect.width && setWidth(entry.contentRect.width));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return [ref, width] as const;
}

/** One report table: search, pages, totals for money, and PDF export. It never scrolls
 *  sideways: when columns do not fit, each row's name carries a hover card and opens a sheet holding
 *  every column. `profile` asks for that even when they fit, and adds the person's activity. */
export function ReportTable({ table, file, owner, subtitle, color, profile }: { table: ReportTableData; file: string; owner: string; subtitle: string; color: string; profile?: { activity?: ReportTableData } }) {
  const [picked, setPicked] = React.useState<ReportRow | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [box, width] = useWidth();
  const { columns } = table;
  const fitted = fit(columns, width);
  const visible = fitted.shown;
  const detailed = fitted.cut || Boolean(profile);
  const lead = columns[leadOf(columns)];

  const needle = query.trim().toLowerCase();
  const rows = needle ? table.rows.filter((r) => columns.some((c) => text(c, r[c.key]).toLowerCase().includes(needle))) : table.rows;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages - 1);
  const shown = rows.slice(at * PAGE, at * PAGE + PAGE);
  const totals = visible.map((c) => (c.kind === "money" && SUMMED.has(c.key) ? rows.reduce((n, r) => n + Number(r[c.key] ?? 0), 0) : null));

  /** Every column of the rows now listed (after search), not only the ones on screen. */
  async function exportPdf() {
    setExporting(true);
    try {
      const sums = columns.map((c) => (c.kind === "money" && SUMMED.has(c.key) ? money(rows.reduce((n, r) => n + Number(r[c.key] ?? 0), 0)) : ""));
      const notes = [subtitle, needle && `search “${query.trim()}”`, table.total > table.rows.length && `first ${table.rows.length} of ${table.total} rows`];
      await downloadPdf({
        file,
        owner,
        title: table.title,
        subtitle: notes.filter(Boolean).join(" · "),
        columns: columns.map((c) => ({ label: c.label, right: numeric(c) })),
        rows: rows.map((r) => columns.map((c) => (c.kind === "status" && !blank(r[c.key]) ? titleCase(String(r[c.key])) : text(c, r[c.key])))),
        totals: sums.some(Boolean) ? sums.map((t, i) => (i === 0 ? "Total" : t)) : undefined,
      });
    } catch {
      toast.error("The PDF could not be made. Try again.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div ref={box} className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder={`Search ${table.title.toLowerCase()}…`}
            aria-label={`Search ${table.title}`}
            className="h-10 rounded-xl pl-9"
          />
        </div>
        <Button className="gym-tile-icon h-10 rounded-xl px-4 font-semibold max-sm:w-full" disabled={!rows.length || exporting} onClick={exportPdf}>
          {exporting ? <Spin /> : <FileDown />} {exporting ? "Preparing PDF…" : "Export PDF"}
        </Button>
      </div>

      <div className="gym-report-table overflow-hidden rounded-2xl border">
        <Table>
          <TableHeader>
            <TableRow>
              {visible.map((c) => (
                <TableHead key={c.key} className={cn(numeric(c) && "text-right")}>
                  {c.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 ? (
              <TableRow>
                <TableCell colSpan={visible.length} className="h-28 text-center text-muted-foreground">
                  {needle ? "Nothing matches your search." : "Nothing recorded for this report."}
                </TableCell>
              </TableRow>
            ) : (
              shown.map((r, i) => (
                <TableRow key={at * PAGE + i}>
                  {visible.map((c, j) => (
                    <TableCell key={c.key} className={cn(numeric(c) && "text-right tabular-nums")}>
                      {detailed && c.key === lead.key ? (
                        <ProfileName columns={columns} lead={lead} row={r} text={text} color={color} onOpen={() => setPicked(r)} />
                      ) : (
                        <Cell column={c} value={r[c.key]} first={j === 0} />
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
          {rows.length > 0 && totals.some((t) => t !== null) && (
            <TableFooter>
              <TableRow>
                {visible.map((c, j) => (
                  <TableCell key={c.key} className={cn("font-semibold", numeric(c) && "text-right tabular-nums")}>
                    {j === 0 ? "Total" : totals[j] !== null ? money(totals[j]) : ""}
                  </TableCell>
                ))}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {rows.length ? `${at * PAGE + 1}–${at * PAGE + shown.length} of ${rows.length}` : "0 rows"}
          {table.total > table.rows.length && ` · the first ${table.rows.length} of ${table.total} rows are listed; choose a shorter period`}
        </span>
        {pages > 1 && (
          <span className="flex items-center gap-2">
            <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={at === 0} onClick={() => setPage(at - 1)}>
              <ChevronLeft />
            </Button>
            Page {at + 1} of {pages}
            <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
              <ChevronRight />
            </Button>
          </span>
        )}
      </div>
      {detailed && <ProfileSheet columns={columns} lead={lead} row={picked} text={text} color={color} activity={profile?.activity} subtitle={`${table.title} · ${subtitle}`} onClose={() => setPicked(null)} />}
    </div>
  );
}
