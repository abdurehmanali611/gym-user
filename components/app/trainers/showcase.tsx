"use client";

/** The visual pieces of a trainer's page. Each takes its colour from the panel it sits in (`--tile`). */

import * as React from "react";
import { format, parseISO } from "date-fns";
import type { LucideIcon } from "lucide-react";
import { tint } from "@/components/app/chart-bits";
import { PersonAvatar } from "@/components/app/section-kit";
import { ErrorBox, Loading } from "@/components/app/ui-bits";
import type { FetchState } from "@/hooks/use-fetch";
import { cn } from "@/lib/utils";

export const GREEN = "var(--primary)";
/** The colour of the Trainers menu button. */
export const WARM = "var(--page, var(--orange))";

/** One block of the page: a glowing card with a bold heading. */
export function Panel({ title, subtitle, icon: Icon, color, aside, className, fill, children }: { fill?: boolean; title: string; subtitle?: string; icon: LucideIcon; color: string; aside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} style={tint(color)} className={cn("gym-fade-in relative flex min-w-0 flex-col overflow-hidden rounded-[2rem] border border-[color-mix(in_oklab,var(--tile)_35%,transparent)] bg-card shadow-[0_30px_60px_-42px_var(--tile)]", className)}>
      <span aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-[color-mix(in_oklab,var(--tile)_26%,transparent)] blur-3xl" />
      <Icon aria-hidden className="pointer-events-none absolute -right-6 -top-6 size-32 -rotate-12 text-[var(--tile)] opacity-[0.09]" />
      <header className="relative flex flex-wrap items-center gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <span className="grid size-12 shrink-0 -rotate-6 place-items-center rounded-2xl bg-[linear-gradient(135deg,var(--tile),color-mix(in_oklab,var(--tile)_55%,#000))] text-white shadow-[0_14px_24px_-12px_var(--tile)]">
          <Icon className="size-6 rotate-6" />
        </span>
        <div className="mr-auto min-w-0">
          <h2 id={id} className="text-xl font-semibold uppercase leading-tight tracking-wide">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {aside}
      </header>
      <div className={cn("relative flex-1 p-5 sm:p-6", fill && "flex flex-col")}>{children}</div>
    </section>
  );
}

/** The big number at the end of a panel's heading. */
export function Count({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <p className="flex items-baseline gap-1.5 rounded-2xl border border-[color-mix(in_oklab,var(--tile)_40%,transparent)] bg-[color-mix(in_oklab,var(--tile)_14%,transparent)] px-3.5 py-1.5">
      <span className="font-display text-2xl font-semibold tabular-nums text-[var(--tile)]">{value}</span>
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
    </p>
  );
}

export function Hollow({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint?: string }) {
  return (
    <div className="grid h-full min-h-40 place-content-center justify-items-center gap-2 rounded-3xl border-2 border-dashed border-[color-mix(in_oklab,var(--tile)_35%,transparent)] px-4 py-8 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-[color-mix(in_oklab,var(--tile)_16%,transparent)] text-[var(--tile)]">
        <Icon className="size-7" />
      </span>
      <p className="font-semibold">{title}</p>
      {hint && <p className="max-w-xs text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** A panel's body while its records load, fail or turn out empty. */
export function Records({ state, count, icon, empty, hint, children }: { state: FetchState<unknown>; count: number; icon: LucideIcon; empty: string; hint?: string; children: React.ReactNode }) {
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  if (!state.data) return <Loading compact />;
  if (!count) return <Hollow icon={icon} title={empty} hint={hint} />;
  return <>{children}</>;
}

/** A percentage drawn as a ring, with the figure in the middle. */
export function Ring({ value, label, note, center, color, size = "size-32" }: { value: number; label: string; note?: string; center?: React.ReactNode; color?: string; size?: string }) {
  const shown = Math.max(0, Math.min(value, 100));
  return (
    <figure style={color ? tint(color) : undefined} className="grid justify-items-center gap-2 text-center">
      <div className={cn("relative", size)}>
        <svg viewBox="0 0 120 120" aria-hidden className="size-full -rotate-90 drop-shadow-[0_8px_14px_color-mix(in_oklab,var(--tile)_35%,transparent)]">
          <circle cx="60" cy="60" r="50" fill="none" strokeWidth="12" className="stroke-[color-mix(in_oklab,var(--tile)_16%,transparent)]" />
          {shown > 0 && <circle cx="60" cy="60" r="50" fill="none" strokeWidth="12" strokeLinecap="round" pathLength={100} strokeDasharray={`${shown} 100`} className="stroke-[var(--tile)] transition-[stroke-dasharray] duration-700" />}
        </svg>
        <span className="absolute inset-0 grid place-content-center font-display text-3xl font-semibold tabular-nums">{center ?? `${shown}%`}</span>
      </div>
      <figcaption>
        <span className="block text-sm font-semibold">{label}</span>
        {note && <span className="block text-xs text-muted-foreground">{note}</span>}
      </figcaption>
    </figure>
  );
}

export type Column = { key: string; label: string; value: number; note: string };

/** Upright bars, one per month, each with its percentage on top. */
export function Columns({ data }: { data: Column[] }) {
  return (
    <ul className="flex h-60 items-stretch gap-2 sm:gap-3">
      {data.map((d, i) => (
        <li key={d.key} title={`${d.label}: ${d.value}% · ${d.note}`} className="flex min-w-0 flex-1 flex-col items-center gap-2">
          <span className="font-display text-sm font-semibold tabular-nums">{d.value}%</span>
          <span className="relative w-full max-w-12 flex-1 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--tile)_12%,transparent)]">
            <span
              className={cn("absolute inset-x-0 bottom-0 rounded-full bg-[linear-gradient(180deg,var(--tile),color-mix(in_oklab,var(--tile)_45%,transparent))] transition-[height] duration-700", i === data.length - 1 && "shadow-[0_0_22px_var(--tile)]")}
              style={{ height: `${Math.min(d.value, 100)}%` }}
            />
          </span>
          <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{d.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** A torn-off calendar page. */
export function DateBlock({ iso, solid }: { iso: string; solid?: boolean }) {
  const d = parseISO(iso);
  return (
    <span className={cn("grid w-16 shrink-0 place-items-center rounded-2xl py-2 leading-none", solid ? "bg-[linear-gradient(160deg,var(--tile),color-mix(in_oklab,var(--tile)_55%,#000))] text-white shadow-[0_14px_22px_-14px_var(--tile)]" : "bg-[color-mix(in_oklab,var(--tile)_16%,transparent)] text-[var(--tile)]")}>
      <span className="text-[10px] font-bold uppercase tracking-[0.16em]">{format(d, "EEE")}</span>
      <span className="my-0.5 font-display text-3xl font-semibold tabular-nums">{format(d, "d")}</span>
      <span className="text-[10px] font-bold uppercase tracking-[0.16em]">{format(d, "MMM")}</span>
    </span>
  );
}

export type Moment = { key: React.Key; icon: LucideIcon; title: React.ReactNode; detail?: React.ReactNode; end?: React.ReactNode; color?: string };

/** Things that happened, newest first, strung on a line. */
export function Timeline({ items }: { items: Moment[] }) {
  return (
    <ol className="relative grid grid-cols-1 gap-3 before:absolute before:bottom-5 before:left-5 before:top-5 before:w-0.5 before:rounded-full before:bg-[linear-gradient(180deg,var(--tile),transparent)]">
      {items.map((m) => (
        <li key={m.key} style={m.color ? tint(m.color) : undefined} className="relative flex items-center gap-3.5">
          <span className="relative grid size-10 shrink-0 place-items-center rounded-full border-2 border-[var(--tile)] bg-card text-[var(--tile)]">
            <m.icon className="size-4.5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-[linear-gradient(90deg,color-mix(in_oklab,var(--tile)_13%,transparent),transparent)] px-3.5 py-2.5">
            <span className="min-w-0 flex-1 basis-32">
              <span className="block truncate font-semibold">{m.title}</span>
              {m.detail && <span className="block break-words text-xs text-muted-foreground">{m.detail}</span>}
            </span>
            {m.end && <span className="ml-auto shrink-0 text-right text-sm font-semibold tabular-nums">{m.end}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** A person as a small portrait card. */
export function PersonTile({ name, line, sub, tag, color }: { name: string; line: string; sub?: string; tag: React.ReactNode; color: string }) {
  return (
    <li style={tint(color)} className="gym-lift relative flex min-w-0 flex-col items-center gap-2 overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_35%,transparent)] bg-background/50 px-3 pb-4 pt-5 text-center">
      <span aria-hidden className="absolute inset-x-0 top-0 h-14 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--tile)_34%,transparent),transparent)]" />
      <PersonAvatar name={name} className="relative size-16 text-lg" />
      <span className="relative w-full">
        <span className="block truncate font-semibold">{name}</span>
        <span className="block truncate text-xs text-muted-foreground">{line}</span>
        {sub && <span className="block truncate text-xs tabular-nums text-muted-foreground">{sub}</span>}
      </span>
      <span className="relative mt-auto">{tag}</span>
    </li>
  );
}

/** Facts as labelled lines, each with its own icon. */
export function InfoList({ items }: { items: { icon: LucideIcon; label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="grid gap-1">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-3 border-b border-dashed border-[color-mix(in_oklab,var(--tile)_28%,transparent)] py-2.5 last:border-0">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--tile)_16%,transparent)] text-[var(--tile)]">
            <i.icon className="size-4.5" />
          </span>
          <dt className="text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">{i.label}</dt>
          <dd className="ml-auto min-w-0 truncate text-right font-semibold">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A large figure on a tinted block. */
export function Figure({ label, value, color }: { label: string; value: React.ReactNode; color?: string }) {
  return (
    <div style={color ? tint(color) : undefined} className="min-w-0 rounded-3xl bg-[linear-gradient(145deg,color-mix(in_oklab,var(--tile)_24%,transparent),color-mix(in_oklab,var(--tile)_6%,transparent))] px-4 py-3.5 text-center">
      <p className="truncate font-display text-3xl font-semibold tabular-nums text-[var(--tile)]">{value}</p>
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
    </div>
  );
}
