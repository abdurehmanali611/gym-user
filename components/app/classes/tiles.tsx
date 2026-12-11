"use client";

import { Check } from "lucide-react";
import { tint } from "@/components/app/chart-bits";
import type { View } from "@/components/app/section-kit";
import { cn } from "@/lib/utils";

export type Part = { view: View; count: number | undefined; on: boolean; onPick: () => void };

const shown = (n: number | undefined) => (n === undefined ? "—" : n.toLocaleString("en-US"));
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
/** From ten thousand up a figure is shortened ("12.4K"); the exact one shows on hover. */
const short = (n: number | undefined) => (n !== undefined && n >= 10000 ? compact.format(n) : shown(n));

/** One of the two cards at the top: its number, and a click shows what it counts.
    `parts` are smaller figures inside it, each narrowing the list to its own. */
export function ClassTile({ view, count, on, onPick, parts, className }: { view: View; count: number | undefined; on: boolean; onPick: () => void; parts?: Part[]; className?: string }) {
  return (
    <div
      style={tint(view.color)}
      className={cn(
        "gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border",
        on
          ? "border-[var(--tile)] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_44%,var(--card)),color-mix(in_oklab,var(--tile)_10%,var(--card))_80%)] shadow-[0_24px_46px_-22px_var(--tile)]"
          : "border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_24%,var(--card)),var(--card)_72%)] shadow-[0_22px_44px_-30px_var(--tile)]",
        className,
      )}
    >
      <view.icon aria-hidden className="pointer-events-none absolute -right-6 -top-6 size-32 text-[var(--tile)] opacity-10" />
      <button type="button" aria-pressed={on} onClick={onPick} className="gym-press relative flex flex-1 cursor-pointer items-center gap-4 p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:p-5">
        <span className="gym-dot grid size-14 shrink-0 place-items-center rounded-2xl">
          <view.icon className="size-7" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
            {view.label}
            {on && (
              <span aria-hidden className="grid size-4.5 shrink-0 place-items-center rounded-full bg-[var(--tile)] text-black">
                <Check className="size-3" strokeWidth={3} />
              </span>
            )}
          </span>
          <span className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="font-display text-5xl font-semibold leading-none tabular-nums">{shown(count)}</span>
            <span className="text-xs text-muted-foreground">{view.hint}</span>
          </span>
        </span>
      </button>

      {parts && (
        // Equal cards, number over name, so a long number never pushes its name around.
        <div role="group" aria-label={`Show ${view.label.toLowerCase()}`} className={cn("relative grid gap-2.5 px-3 pb-4 sm:gap-3 sm:px-4", parts.length === 4 ? "grid-cols-2 sm:grid-cols-4" : parts.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
          {parts.map((p) => (
            <button
              key={p.view.key}
              type="button"
              aria-pressed={p.on}
              onClick={p.onPick}
              title={`${p.view.label}: ${shown(p.count)}`}
              style={tint(p.view.color)}
              className={cn(
                "gym-press group/part relative flex min-w-0 cursor-pointer flex-col items-center gap-1 overflow-hidden rounded-2xl border px-1.5 py-2.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                p.on ? "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_26%,var(--card))]" : "border-foreground/10 bg-background/45 hover:border-[color-mix(in_oklab,var(--tile)_45%,transparent)] hover:bg-background/70",
              )}
            >
              <span className="max-w-full truncate font-display text-2xl font-semibold leading-none tabular-nums">{short(p.count)}</span>
              <span className={cn("flex max-w-full items-center gap-1.5 text-[11px] font-semibold uppercase leading-none tracking-[0.06em]", p.on ? "text-foreground" : "text-muted-foreground group-hover/part:text-foreground")}>
                <p.view.icon aria-hidden className={cn("size-3.5 shrink-0 text-[var(--tile)] max-sm:hidden", parts.length === 4 && "sm:max-2xl:hidden")} />
                <span className="truncate">{p.view.label}</span>
              </span>
              <span aria-hidden className={cn("absolute inset-x-6 bottom-0 h-0.5 rounded-full bg-[var(--tile)] transition-opacity", p.on ? "opacity-100" : "opacity-0")} />
            </button>
          ))}
        </div>
      )}
      <span aria-hidden className={cn("absolute bottom-0 h-1 rounded-t-full", on ? "inset-x-0 bg-[var(--tile)]" : "inset-x-5 bg-[linear-gradient(90deg,var(--tile),transparent)]")} />
    </div>
  );
}
