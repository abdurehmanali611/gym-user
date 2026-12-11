"use client";

import * as React from "react";
import { Building2, Dumbbell, UsersRound, type LucideIcon } from "lucide-react";
import { tint } from "@/components/app/chart-bits";
import { categoryLook } from "@/components/app/cash-out/forms";
import { money } from "@/lib/format";
import type { Expense } from "@/lib/types";
import { cn } from "@/lib/utils";

type Group = { label: string; hint: string; icon: LucideIcon; color: string; categories: Expense["category"][] };

// Every category belongs to exactly one of the three.
const GROUPS: Group[] = [
  { label: "Premises", hint: "Keeping the place running", icon: Building2, color: "var(--page, var(--alert))", categories: ["rent", "utilities", "maintenance"] },
  { label: "Team & growth", hint: "People and promotion", icon: UsersRound, color: "var(--primary)", categories: ["salary", "marketing"] },
  { label: "Gear & supplies", hint: "What the gym uses", icon: Dumbbell, color: "var(--pink)", categories: ["equipment", "supplies", "other"] },
];

const total = (rows: Expense[]) => rows.reduce((n, r) => n + Number(r.amount), 0);

/** A ring filled to `share` per cent. */
function Ring({ share }: { share: number }) {
  return (
    <span className="relative grid size-20 shrink-0 place-items-center">
      <svg viewBox="0 0 36 36" aria-hidden className="absolute inset-0 -rotate-90">
        <circle cx="18" cy="18" r="15.915" fill="none" strokeWidth="3.5" className="stroke-background/70" />
        <circle cx="18" cy="18" r="15.915" fill="none" strokeWidth="3.5" strokeLinecap="round" stroke="var(--tile)" strokeDasharray={`${share} 100`} className={cn("transition-[stroke-dasharray] duration-500 motion-reduce:transition-none", !share && "opacity-0")} />
      </svg>
      <span className="font-display text-lg font-bold tabular-nums">{Math.round(share)}%</span>
    </span>
  );
}

function GroupCard({ group, rows, all }: { group: Group; rows: Expense[] | null; all: number }) {
  // The category under the pointer takes over the figure and the ring.
  const [hover, setHover] = React.useState<Expense["category"] | null>(null);
  const mine = (rows ?? []).filter((x) => group.categories.includes(x.category));
  const parts = group.categories.map((c) => ({ key: c, ...categoryLook(c), sum: total(mine.filter((x) => x.category === c)) }));
  const sum = total(mine);
  const active = parts.find((p) => p.key === hover);
  const shown = active ? active.sum : sum;

  return (
    <article
      style={tint(group.color)}
      className="group relative overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-[linear-gradient(145deg,color-mix(in_oklab,var(--tile)_26%,var(--card)),var(--card)_70%)] p-5 shadow-[0_22px_44px_-30px_var(--tile)] transition duration-300 hover:-translate-y-1 hover:border-[var(--tile)] hover:shadow-[0_28px_50px_-26px_var(--tile)] motion-reduce:transform-none"
    >
      <group.icon aria-hidden className="pointer-events-none absolute -right-6 -top-6 size-32 text-[var(--tile)] opacity-10 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110 motion-reduce:transform-none" />
      <header className="flex items-center gap-3">
        <span className="gym-dot grid size-12 shrink-0 place-items-center rounded-2xl">
          <group.icon className="size-6" />
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold uppercase tracking-[0.1em]">{group.label}</h2>
          <p className="truncate text-xs text-muted-foreground">{group.hint}</p>
        </div>
      </header>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-3xl font-bold leading-tight tabular-nums">{rows ? money(shown) : "…"}</p>
          <p className="truncate text-xs font-semibold text-[var(--tile)]">{active ? active.label : "of all spending"}</p>
        </div>
        <Ring share={all ? (shown / all) * 100 : 0} />
      </div>

      <ul className="mt-4 space-y-1.5">
        {parts.map((p) => (
          <li
            key={p.key}
            onMouseEnter={() => setHover(p.key)}
            onMouseLeave={() => setHover(null)}
            className={cn("rounded-xl border border-transparent bg-background/45 px-3 py-2 transition-colors", hover === p.key && "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_18%,transparent)]")}
          >
            <span className="flex items-center gap-2 text-xs">
              <p.icon aria-hidden className="size-3.5 shrink-0 text-[var(--tile)]" />
              <span className="truncate font-semibold">{p.label}</span>
              <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">{money(p.sum)}</span>
            </span>
            <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-full bg-background/70">
              <span className="block h-full rounded-full bg-[var(--tile)] transition-[width] duration-500" style={{ width: `${sum ? (p.sum / sum) * 100 : 0}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}

/** The spending of the chosen dates in three groups. Figures to read, not to press. */
export function SpendingGroups({ rows }: { rows: Expense[] | null }) {
  const all = total(rows ?? []);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {GROUPS.map((g) => (
        <GroupCard key={g.label} group={g} rows={rows} all={all} />
      ))}
    </div>
  );
}
