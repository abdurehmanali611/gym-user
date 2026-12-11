"use client";

import * as React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// The colourful pieces shared by the overview and the detailed reports.

export const PALETTE = ["var(--primary)", "var(--people)", "var(--money)", "var(--info)", "var(--pink)", "var(--orange)", "var(--success)"];

export const tooltip = {
  contentStyle: { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12, boxShadow: "0 14px 34px -18px rgb(0 0 0 / 0.6)" },
  labelStyle: { color: "var(--foreground)", fontWeight: 600 },
  itemStyle: { color: "var(--foreground)" },
};
export const cursor = { fill: "var(--muted)", opacity: 0.45 };
export const axis = { tick: { fill: "var(--muted-foreground)", fontSize: 11 }, tickLine: false, axisLine: false } as const;

export const tint = (color: string) => ({ "--tile": color }) as React.CSSProperties;

export function Nothing({ text, icon: Icon }: { text: string; icon: LucideIcon }) {
  return (
    <div className="grid h-56 place-content-center justify-items-center gap-3 rounded-2xl border border-dashed border-[color-mix(in_oklab,var(--tile)_35%,var(--border))] px-4 text-center">
      <span className="gym-dot grid size-12 place-items-center rounded-2xl">
        <Icon className="size-5" />
      </span>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

export function Card({ title, icon: Icon, color, note, children, className }: { title: string; icon: LucideIcon; color: string; note?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("gym-chart gym-fade-in min-w-0 p-4 sm:p-5", className)} style={tint(color)}>
      <header className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="gym-tile-icon grid size-9 place-items-center rounded-xl">
          <Icon className="size-4.5" />
        </span>
        <h2 className="text-xl font-semibold uppercase leading-none">{title}</h2>
        {note && <span className="ml-auto text-xs text-muted-foreground">{note}</span>}
      </header>
      {children}
    </section>
  );
}

export function Tile({ label, value, sub, icon: Icon, color }: { label: string; value: React.ReactNode; sub: string; icon: LucideIcon; color: string }) {
  return (
    <div className="gym-tile gym-lift gym-fade-in flex items-center gap-4 p-4 sm:p-5" style={tint(color)}>
      <span className="gym-tile-icon grid size-13 shrink-0 place-items-center rounded-2xl">
        <Icon className="size-6" />
      </span>
      <div className="relative min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        <p className="whitespace-nowrap font-display text-3xl font-semibold leading-tight tabular-nums text-[var(--tile)]">{value}</p>
        <p className="truncate text-xs text-muted-foreground">{sub}</p>
      </div>
    </div>
  );
}

export function Key({ items }: { items: [string, string][] }) {
  return (
    <span className="flex gap-3">
      {items.map(([name, color]) => (
        <span key={name} className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: color }} /> {name}
        </span>
      ))}
    </span>
  );
}

/** A ring with its legend under it: how a total splits. */
export function Donut({ data, total, unit, icon, format: show }: { data: { name: string; value: number; color: string }[]; total: string; unit: string; icon: LucideIcon; format: (n: number) => string }) {
  const shown = data.filter((d) => d.value > 0);
  if (!shown.length) return <Nothing icon={icon} text="Nothing recorded in this period." />;
  const sum = shown.reduce((n, d) => n + d.value, 0);
  return (
    <div className="flex min-h-56 flex-col gap-3">
      <div className="relative min-h-32 flex-1">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={shown} dataKey="value" nameKey="name" innerRadius="70%" outerRadius="100%" paddingAngle={shown.length > 1 ? 4 : 0} cornerRadius={6} stroke="none">
              {shown.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Pie>
            <Tooltip {...tooltip} formatter={(v) => show(Number(v))} wrapperStyle={{ zIndex: 10 }} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center leading-tight">
          <p className="font-display text-2xl font-semibold">{total}</p>
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{unit}</p>
        </div>
      </div>
      <ul className="grid gap-1.5 text-sm">
        {shown.map((d) => (
          <li key={d.name} className="flex items-center gap-2 rounded-lg px-2.5 py-1" style={{ background: `color-mix(in oklab, ${d.color} 10%, transparent)` }}>
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
            <span className="truncate">{d.name}</span>
            <span className="ml-auto whitespace-nowrap font-semibold tabular-nums">{show(d.value)}</span>
            <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{Math.round((d.value / sum) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Shares({ rows, icon, empty, show }: { rows: { name: string; value: number; color: string }[]; icon: LucideIcon; empty: string; show: (n: number) => string }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (!max) return <Nothing icon={icon} text={empty} />;
  return (
    <ul className="grid min-h-56 content-center gap-4">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
              <span className="truncate">{r.name}</span>
            </span>
            <span className="whitespace-nowrap font-semibold tabular-nums">{show(r.value)}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none"
              style={{ width: `${(r.value / max) * 100}%`, background: `linear-gradient(90deg, color-mix(in oklab, ${r.color} 55%, transparent), ${r.color})` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
