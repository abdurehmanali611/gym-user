"use client";

import * as React from "react";
import { HoverCard } from "radix-ui";
import { CalendarDays, ChevronRight, History, PanelRightOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PersonAvatar } from "@/components/app/section-kit";
import { StatusBadge } from "@/components/app/ui-bits";
import { dateTime } from "@/lib/format";
import type { ReportColumn, ReportRow, ReportTableData } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  columns: ReportColumn[];
  /** The column that names the row. */
  lead: ReportColumn;
  row: ReportRow;
  /** How a value reads in the table. */
  text: (c: ReportColumn, v: ReportRow[string]) => string;
  /** The surrounding colour; a sheet is drawn outside the table, so it is told. */
  color: string;
};

/** The money worth showing first when there is only room for some of it. */
const HEADLINE = ["revenue", "net", "amount", "approved", "paid", "owed", "price", "expenses"];

/** The parts of a row: who or what it is, its figures, and everything else. */
function parts({ columns, lead, row, text }: Omit<Props, "color">) {
  const rest = columns.filter((c) => c.key !== lead.key);
  const status = rest.find((c) => c.kind === "status");
  const username = row.username ? String(row.username) : "";
  const role = row.role ? String(row.role) : "";
  const about = username || role
    ? [username && `@${username}`, role]
    : [columns[0].key !== lead.key ? text(columns[0], row[columns[0].key]) : "", row.type, row.phone];
  return {
    name: text(lead, row[lead.key]),
    dated: lead.kind === "date" || lead.kind === "datetime",
    about: about.filter(Boolean).join(" · "),
    status,
    money: rest.filter((c) => c.kind === "money"),
    counts: rest.filter((c) => c.kind === "number"),
    other: rest.filter((c) => c !== status && !["money", "number"].includes(c.kind) && c.key !== "role" && c.key !== "username"),
  };
}

function Mark({ name, dated, className }: { name: string; dated: boolean; className: string }) {
  if (!dated) return <PersonAvatar name={name} className={className} />;
  return (
    <span className={cn("gym-dot grid shrink-0 place-items-center rounded-full", className)}>
      <CalendarDays className="size-1/2" />
    </span>
  );
}

function Value({ column, row, text }: { column: ReportColumn; row: ReportRow; text: Props["text"] }) {
  return column.kind === "status" && row[column.key] ? <StatusBadge status={String(row[column.key])} /> : text(column, row[column.key]);
}

function Identity({ title, ...props }: Omit<Props, "color"> & { title?: React.ReactNode }) {
  const p = parts(props);
  return (
    <div className="flex min-w-0 items-start gap-3.5">
      <Mark name={p.name} dated={p.dated} className="size-13" />
      <div className="min-w-0 flex-1">
        {title ?? <p className="break-words text-base font-semibold uppercase leading-tight">{p.name}</p>}
        <p className="truncate text-xs text-muted-foreground">{p.about}</p>
        {p.status && props.row[p.status.key] ? (
          <div className="mt-1.5">
            <StatusBadge status={String(props.row[p.status.key])} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Money({ columns, row, text }: { columns: ReportColumn[]; row: ReportRow; text: Props["text"] }) {
  const many = columns.length > 1;
  return (
    <div className={cn("grid gap-2", many && "grid-cols-2")}>
      {columns.map((c) => (
        <div key={c.key} className={cn("gym-tile min-w-0", many ? "px-3 py-2" : "px-4 py-3")} style={{ "--tile": "var(--money)" } as React.CSSProperties}>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{c.label}</p>
          <p className={cn("font-display font-semibold tabular-nums text-[var(--tile)] [overflow-wrap:anywhere]", many ? "text-base" : "text-2xl")}>{text(c, row[c.key])}</p>
        </div>
      ))}
    </div>
  );
}

function Facts({ columns, row, text, className }: { columns: ReportColumn[]; row: ReportRow; text: Props["text"]; className?: string }) {
  if (!columns.length) return null;
  return (
    <dl className={cn("divide-y rounded-2xl border bg-muted/30 px-4", className)}>
      {columns.map((c) => (
        <div key={c.key} className="flex items-center justify-between gap-3 py-3">
          <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{c.label}</dt>
          <dd className="min-w-0 text-right font-semibold [overflow-wrap:anywhere]">
            <Value column={c} row={row} text={text} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Count({ label, value }: { label: string; value: string }) {
  return (
    <div className="gym-row min-w-0 rounded-xl px-3 py-2">
      <p className="font-display text-xl font-semibold leading-tight tabular-nums text-[var(--tile)]">{value}</p>
      <p className="text-[10px] font-bold uppercase leading-tight tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

/** A row's name in a report: hover for the key figures and a button, click for the full sheet. */
export function ProfileName({ color, onOpen, ...props }: Props & { onOpen: () => void }) {
  const [hover, setHover] = React.useState(false);
  const p = parts(props);
  const { row, text } = props;
  const rank = (c: ReportColumn) => (HEADLINE.includes(c.key) ? HEADLINE.indexOf(c.key) : HEADLINE.length);
  const money = [...p.money].sort((a, b) => rank(a) - rank(b)).slice(0, 4);
  const open = () => {
    setHover(false);
    onOpen();
  };
  return (
    <HoverCard.Root open={hover} onOpenChange={setHover} openDelay={200} closeDelay={120}>
      <HoverCard.Trigger asChild>
        <button
          type="button"
          onClick={open}
          aria-label={`Details for ${p.name}`}
          className="group/name -mx-2 -my-1.5 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-left font-semibold outline-none transition-colors hover:bg-[color-mix(in_oklab,var(--tile)_14%,transparent)] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Mark name={p.name} dated={p.dated} className="size-8 max-sm:hidden" />
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.name}</span>
          <ChevronRight className="size-4 shrink-0 text-[var(--tile)] opacity-50 transition-opacity group-hover/name:opacity-100" />
        </button>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          style={{ "--tile": color } as React.CSSProperties}
          className="z-50 max-h-(--radix-hover-card-content-available-height) w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl [scrollbar-width:none] border border-[color-mix(in_oklab,var(--tile)_45%,var(--border))] bg-popover text-sm text-popover-foreground shadow-2xl animate-in fade-in zoom-in-95"
        >
          <div className="h-1 bg-linear-to-r from-[var(--tile)] via-people to-money" />
          <div className="space-y-3 p-4">
            <Identity {...props} />
            {money.length > 0 && <Money columns={money} row={row} text={text} />}
            {p.counts.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {p.counts.slice(0, 3).map((c) => (
                  <Count key={c.key} label={c.label} value={text(c, row[c.key])} />
                ))}
              </div>
            )}
            {money.length === 0 && p.counts.length === 0 && <Facts columns={p.other.slice(0, 3)} row={row} text={text} />}
            <Button className="gym-press h-10 w-full rounded-xl font-semibold" onClick={open}>
              <PanelRightOpen /> Open details
            </Button>
          </div>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}

/** Everything a report holds about one row. `activity` is the report's log, matched by username. */
export function ProfileSheet({ columns, lead, row, text, color, subtitle, activity, onClose }: Omit<Props, "row"> & { row: ReportRow | null; subtitle: string; activity?: ReportTableData; onClose: () => void }) {
  const p = row && parts({ columns, lead, row, text });
  return (
    <Sheet open={Boolean(row)} onOpenChange={(o) => !o && onClose()}>
      {row && p && (
        <SheetContent style={{ "--tile": color } as React.CSSProperties} className="w-full gap-0 overflow-y-auto p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
          <div className="h-1.5 shrink-0 bg-linear-to-r from-[var(--tile)] via-people to-money" />
          <SheetHeader className="border-b bg-[color-mix(in_oklab,var(--tile)_10%,transparent)] p-5 pr-12">
            <Identity columns={columns} lead={lead} row={row} text={text} title={<SheetTitle className="break-words text-xl font-semibold uppercase leading-tight">{p.name}</SheetTitle>} />
            <SheetDescription className="text-xs">{subtitle}</SheetDescription>
          </SheetHeader>
          <div className="space-y-5 p-5">
            {p.money.length > 0 && <Money columns={p.money} row={row} text={text} />}
            {p.counts.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {p.counts.map((c) => (
                  <Count key={c.key} label={c.label} value={text(c, row[c.key])} />
                ))}
              </div>
            )}
            <Facts columns={p.other} row={row} text={text} />
            {activity && <Activity table={activity} who={String(row.username ?? "")} />}
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
}

function Activity({ table, who }: { table: ReportTableData; who: string }) {
  const mine = table.rows.filter((r) => r.who === who);
  const shown = mine.slice(0, 15);
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold uppercase">
        <History className="size-4 text-[var(--tile)]" /> Activity in this period
        {mine.length > shown.length && <span className="ml-auto text-xs font-normal normal-case text-muted-foreground">latest {shown.length} of {mine.length}</span>}
      </h3>
      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">Nothing logged in this period.</p>
      ) : (
        <ul className="grid gap-1.5">
          {shown.map((r, i) => (
            <li key={i} className="gym-row rounded-xl px-3 py-2">
              <p className="font-semibold">{String(r.action)}</p>
              <p className="text-xs text-muted-foreground">
                {[r.entity, r.when && dateTime(String(r.when).slice(0, 16))].filter(Boolean).join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
