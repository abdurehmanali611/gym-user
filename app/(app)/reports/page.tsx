"use client";

import * as React from "react";
import { startOfDay } from "date-fns";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Banknote,
  CalendarDays,
  ChartColumn,
  ChartPie,
  ClipboardList,
  FileText,
  History,
  ListChecks,
  Rows3,
  DoorOpen,
  Dumbbell,
  LayoutList,
  Percent,
  Sparkles,
  Table2,
  Timer,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { axis, Card, cursor, Donut, Key, Nothing, Shares, Tile, tint, tooltip } from "@/components/app/chart-bits";
import { PeriodFilter } from "@/components/app/period-filter";
import { gymNames } from "@/components/app/top-bar";
import { ReportTable } from "@/components/app/report-table";
import { ReportHighlights } from "@/components/app/report-highlights";
import { ErrorBox, Loading, NoAccess } from "@/components/app/ui-bits";
import { useFetch } from "@/hooks/use-fetch";
import { useAuth } from "@/lib/auth";
import { date, isoDay, money } from "@/lib/format";
import { periodRange, type Period } from "@/lib/period";
import type { ReportChart, ReportKpi, ReportTableData, SectionReport } from "@/lib/types";
import { cn } from "@/lib/utils";

// The page is two colours: green and the blue of its menu button.
const GREEN = "var(--primary)";
const BLUE = "var(--page, var(--info))";
// Slices and bars: the two colours in turn, then their lighter and deeper shades.
const SHADES = [GREEN, BLUE, "var(--info)", "var(--pink)", "var(--lime)", "var(--people)", "var(--success)", "var(--orange)"];

const SECTIONS: Record<string, { label: string; hint: string; icon: LucideIcon; color: string }> = {
  members: { label: "Members", hint: "Registrations, plans and visits", icon: Users, color: GREEN },
  clients: { label: "Clients", hint: "Coaching, workouts and progress", icon: ClipboardList, color: BLUE },
  trainers: { label: "Trainers", hint: "Branch and freelance trainers", icon: Dumbbell, color: GREEN },
  payments: { label: "Payments", hint: "Collections, dues and approvals", icon: Wallet, color: BLUE },
  "walk-ins": { label: "Walk-ins", hint: "Day visitors and their fees", icon: Timer, color: GREEN },
  attendance: { label: "Attendance", hint: "Every scan at the door", icon: DoorOpen, color: BLUE },
  classes: { label: "Events & classes", hint: "Schedule, seats and bookings", icon: CalendarDays, color: GREEN },
  cashbook: { label: "Revenue & expenses", hint: "Daily revenue and spending", icon: Banknote, color: BLUE },
  plans: { label: "Plans", hint: "What members buy", icon: LayoutList, color: GREEN },
  staff: { label: "Staff", hint: "Who did what", icon: UserCog, color: BLUE },
};

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

function figure(k: ReportKpi) {
  if (k.kind === "money") return money(k.value);
  if (k.kind === "percent") return `${k.value}%`;
  return typeof k.value === "number" ? k.value.toLocaleString("en-US") : k.value;
}

function Graph({ chart }: { chart: ReportChart }) {
  const show = (n: number) => (chart.unit === "money" ? money(n) : n.toLocaleString("en-US"));
  const empty = !chart.data.some((d) => chart.series.some((s) => Number(d[s.key])));
  if (empty) return <Nothing icon={chart.type === "donut" ? ChartPie : ChartColumn} text="Nothing recorded for this period." />;

  if (chart.type === "donut") {
    const data = chart.data.map((d, i) => ({ name: String(d.label), value: Number(d.value), color: SHADES[i % SHADES.length] }));
    const total = data.reduce((n, d) => n + d.value, 0);
    return <Donut data={data} icon={ChartPie} total={compact.format(total)} unit={chart.unit === "money" ? "ETB total" : "total"} format={show} />;
  }
  if (chart.type === "hbar") {
    const rows = chart.data.map((d, i) => ({ name: String(d.label), value: Number(d.value), color: SHADES[i % SHADES.length] }));
    return <Shares rows={rows} icon={ChartColumn} empty="Nothing recorded for this period." show={show} />;
  }

  const shared = (
    <>
      <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
      <XAxis dataKey="label" {...axis} minTickGap={12} />
      <YAxis {...axis} allowDecimals={false} tickFormatter={(v: number) => compact.format(v)} />
      <Tooltip {...tooltip} cursor={chart.type === "bar" ? cursor : undefined} formatter={(v) => show(Number(v))} />
    </>
  );
  const colour = (key: string, i: number) => (key === "denied" || key === "cancelled" || key === "spent" ? "var(--alert)" : i === 0 ? "var(--tile)" : "var(--indigo)");
  return (
    <div className="h-60 min-h-60">
      <ResponsiveContainer>
        {chart.type === "area" ? (
          <AreaChart data={chart.data} margin={{ left: -14, right: 8, top: 8 }}>
            {shared}
            {chart.series.map((s, i) => (
              <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={colour(s.key, i)} strokeWidth={2.5} fill={colour(s.key, i)} fillOpacity={0.18} dot={chart.data.length <= 14 ? { r: 3.5, fill: colour(s.key, i), strokeWidth: 0 } : false} />
            ))}
          </AreaChart>
        ) : (
          <BarChart data={chart.data} margin={{ left: -14, right: 8, top: 8 }}>
            {shared}
            {chart.series.map((s, i) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} stackId={chart.stacked ? "all" : undefined} fill={colour(s.key, i)} radius={chart.stacked && i < chart.series.length - 1 ? 0 : [6, 6, 0, 0]} maxBarSize={40} />
            ))}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

/** Columns each chart takes in a three-column grid, widening the last one of a row so no gap is left. */
function spans(charts: ReportChart[]) {
  const out: number[] = [];
  let used = 0;
  charts.forEach((c, i) => {
    const want = c.wide ? 2 : 1;
    if (used + want > 3) {
      out[i - 1] += 3 - used;
      used = 0;
    }
    out[i] = want;
    used = (used + want) % 3;
  });
  if (used) out[out.length - 1] += 3 - used;
  return out;
}

const SPAN = ["", "", "xl:col-span-2", "xl:col-span-3"];

const TAB_ICONS = [Rows3, ListChecks, FileText, History];

/** The section's tables. With more than one, each is chosen from a card that says what it holds and how many rows. */
function DataTables({ report, color, owner, subtitle }: { report: SectionReport; color: string; owner: string; subtitle: string }) {
  const log = report.tables.find((t) => t.title === "Activity log");
  const body = (t: ReportTableData) => (
    <>
      {t.note && <p className="text-xs text-muted-foreground">{t.note}</p>}
      <ReportTable
        table={t}
        owner={owner}
        subtitle={subtitle}
        file={`${report.section}-${t.title.toLowerCase().replace(/\W+/g, "-")}-${report.range.from}-to-${report.range.to}`}
        color={color}
        profile={report.section === "staff" && t.title === "Staff performance" ? { activity: log } : undefined}
      />
    </>
  );

  if (report.tables.length === 1) return <div className="space-y-3">{body(report.tables[0])}</div>;

  return (
    <TabsPrimitive.Root defaultValue={report.tables[0]?.title} className="space-y-4">
      <TabsPrimitive.List aria-label="Data tables" className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11.5rem),1fr))] gap-2.5">
        {report.tables.map((t, i) => {
          const Icon = TAB_ICONS[i % TAB_ICONS.length];
          return (
            <TabsPrimitive.Trigger
              key={t.title}
              value={t.title}
              className="gym-press gym-report-choice group relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:border-[var(--tile)] data-[state=active]:bg-[color-mix(in_oklab,var(--tile)_14%,var(--card))] data-[state=active]:shadow-lg data-[state=active]:shadow-[color-mix(in_oklab,var(--tile)_22%,transparent)]"
            >
              <span className="gym-dot grid size-10 shrink-0 place-items-center rounded-xl group-data-[state=active]:bg-[var(--tile)] group-data-[state=active]:text-background">
                <Icon className="size-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold leading-snug">{t.title}</span>
                <span className="block text-xs text-muted-foreground">
                  <b className="font-display text-base font-semibold tabular-nums text-[var(--tile)]">{t.total.toLocaleString("en-US")}</b> {t.total === 1 ? "row" : "rows"}
                </span>
              </span>
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-[var(--tile)] opacity-0 group-data-[state=active]:opacity-100" />
            </TabsPrimitive.Trigger>
          );
        })}
      </TabsPrimitive.List>
      {report.tables.map((t) => (
        <TabsPrimitive.Content key={t.title} value={t.title} className="space-y-3 outline-none">
          {body(t)}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}

function Report({ report, color, icon, owner, subtitle }: { report: SectionReport; color: string; icon: LucideIcon; owner: string; subtitle: string }) {
  const widths = spans(report.charts);
  const icons: Record<string, LucideIcon> = { money: Wallet, percent: Percent, text: Sparkles, number: icon };
  const hues = color === GREEN ? [GREEN, BLUE] : [BLUE, GREEN];
  return (
    <div className="gym-report space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {report.kpis.map((k, i) => (
          <Tile key={k.label} label={k.label} value={figure(k)} sub={k.sub || " "} icon={icons[k.kind]} color={hues[i % hues.length]} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {report.charts.map((c, i) => {
          const hue = hues[i % hues.length];
          return (
            <Card
              key={c.title}
              title={c.title}
              icon={c.type === "donut" ? ChartPie : ChartColumn}
              color={hue}
              note={c.series.length > 1 ? <Key items={c.series.map((s, n) => [s.label, s.key === "denied" || s.key === "cancelled" || s.key === "spent" ? "var(--alert)" : n === 0 ? hue : "var(--indigo)"])} /> : c.note || undefined}
              className={SPAN[widths[i]]}
            >
              <Graph chart={c} />
            </Card>
          );
        })}
      </div>

      <Card title={report.tables.length === 1 ? report.tables[0].title : "Data tables"} icon={Table2} color={color} note={report.tables.length === 1 ? `${report.tables[0].total.toLocaleString("en-US")} ${report.tables[0].total === 1 ? "row" : "rows"}` : `${report.tables.length} tables`}>
        <DataTables report={report} color={color} owner={owner} subtitle={subtitle} />
      </Card>
    </div>
  );
}

export default function ReportsPage() {
  const { can, user } = useAuth();
  const allowed = can("reports");
  const [pick, setPick] = React.useState<{ period: Period; anchor: Date }>(() => ({ period: "day", anchor: startOfDay(new Date()) }));
  const [chosen, setChosen] = React.useState("members");
  const range = periodRange(pick.period, pick.anchor);
  const list = useFetch<{ sections: string[] }>(allowed ? "/reports/detail/" : null);
  const keys = (list.data?.sections ?? []).filter((k) => SECTIONS[k]);
  const section = keys.includes(chosen) ? chosen : keys[0];
  const report = useFetch<SectionReport>(section ? `/reports/detail/${section}/` : null, { from: isoDay(range.from), to: isoDay(range.to) });
  if (!allowed) return <NoAccess />;

  const look = section ? SECTIONS[section] : null;
  // the previous section's figures are never shown under another section's name
  const data = report.data?.section === section ? report.data : null;

  return (
    <>
      <ReportHighlights sections={keys} onPick={setChosen} />
      {list.error ? (
        <ErrorBox message={list.error} onRetry={list.reload} />
      ) : !look ? (
        <Loading />
      ) : (
        <div className="space-y-4">
          <nav aria-label="Report sections" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {keys.map((k) => {
              const s = SECTIONS[k];
              const on = k === section;
              return (
                <button
                  key={k}
                  type="button"
                  aria-current={on ? "page" : undefined}
                  onClick={() => setChosen(k)}
                  style={tint(s.color)}
                  className={cn(
                    "gym-press flex cursor-pointer items-center gap-2.5 rounded-2xl border p-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    on ? "gym-tile shadow-lg ring-2 ring-[var(--tile)]" : "gym-report-choice",
                  )}
                >
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", on ? "gym-tile-icon" : "gym-dot")}>
                    <s.icon className="size-4.5" />
                  </span>
                  <span className="relative min-w-0 text-sm font-semibold leading-tight">{s.label}</span>
                </button>
              );
            })}
          </nav>

          <PeriodFilter period={pick.period} anchor={pick.anchor} onChange={(period, anchor) => setPick({ period, anchor })} />

          {report.error ? (
            <ErrorBox message={report.error} onRetry={report.reload} />
          ) : !data ? (
            <Loading />
          ) : (
            <div className={cn("transition-opacity", report.loading && "opacity-60")} aria-busy={report.loading}>
              <Report
                key={section}
                report={data}
                color={look.color}
                icon={look.icon}
                owner={user ? `${gymNames(user).gym} · ${gymNames(user).branch}` : "AuraFit"}
                subtitle={`${look.label} report · ${date(data.range.from)}${data.range.to === data.range.from ? "" : ` – ${date(data.range.to)}`}`}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
