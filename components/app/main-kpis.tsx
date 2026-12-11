"use client";

import * as React from "react";
import Link from "next/link";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { ArrowRight, Users, Wallet, type LucideIcon } from "lucide-react";
import { ErrorBox } from "@/components/app/ui-bits";
import { useFetch } from "@/hooks/use-fetch";
import { isoDay, money } from "@/lib/format";
import type { Summary } from "@/lib/types";

type Part = { label: string; value: React.ReactNode };

/** A headline figure with three smaller ones under it; the whole card opens its page. */
export function Kpi({ href, label, value, note, icon: Icon, color, parts }: { href: string; label: string; value: React.ReactNode; note: string; icon: LucideIcon; color: string; parts: Part[] }) {
  return (
    <Link
      href={href}
      style={{ "--tile": color } as React.CSSProperties}
      className="gym-press group relative overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_26%,var(--card)),var(--card)_70%)] p-5 shadow-[0_22px_44px_-30px_var(--tile)] outline-none transition-colors hover:border-[var(--tile)] focus-visible:ring-2 focus-visible:ring-ring sm:p-6"
    >
      <Icon aria-hidden className="pointer-events-none absolute -right-5 -top-5 size-36 text-[var(--tile)] opacity-10" />
      <div className="flex items-center gap-3">
        <span className="gym-dot grid size-12 shrink-0 place-items-center rounded-2xl">
          <Icon className="size-6" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold uppercase tracking-[0.14em]">{label}</span>
          <span className="block truncate text-xs text-muted-foreground">{note}</span>
        </span>
        <ArrowRight className="relative ml-auto size-5 shrink-0 text-[var(--tile)] transition-transform group-hover:translate-x-1 motion-reduce:transform-none" />
      </div>
      <p className="mt-4 truncate font-display text-5xl font-bold tabular-nums leading-none">{value}</p>
      <dl className="mt-5 grid grid-cols-3 gap-2">
        {parts.map((p) => (
          <div key={p.label} className="min-w-0 rounded-xl border border-[color-mix(in_oklab,var(--tile)_25%,transparent)] bg-background/45 px-3 py-2">
            <dt className="truncate text-[11px] uppercase tracking-wide text-muted-foreground">{p.label}</dt>
            <dd className="truncate text-sm font-bold tabular-nums">{p.value}</dd>
          </div>
        ))}
      </dl>
    </Link>
  );
}

/** The two headline figures of the branch: who belongs to the gym and what it earned this month. */
export function MainKpis() {
  const [today] = React.useState(() => new Date());
  const report = useFetch<Summary>("/reports/summary/", { from: isoDay(startOfMonth(today)), to: isoDay(endOfMonth(today)) });
  const d = report.data;
  const month = format(today, "MMMM yyyy");
  const waiting = report.error ? "—" : "…";

  return (
    <section className="mb-5 space-y-3">
      <h1 className="sr-only">Overview</h1>
      {report.error && <ErrorBox message={report.error} onRetry={report.reload} />}
      <div className="grid gap-4 lg:grid-cols-2">
        <Kpi
          href="/members"
          label="Total members"
          note="Everyone registered at this branch"
          value={d ? d.members.total.toLocaleString("en-US") : waiting}
          icon={Users}
          color="var(--primary)"
          parts={[
            { label: "Active", value: d ? (d.members.by_status.active ?? 0) : waiting },
            { label: "New this month", value: d ? d.members.new : waiting },
            { label: "Check-ins", value: d ? d.attendance.allowed.toLocaleString("en-US") : waiting },
          ]}
        />
        <Kpi
          href="/reports"
          label="Revenue this month"
          note={`Collected in ${month}`}
          value={d ? money(d.revenue.total) : waiting}
          icon={Wallet}
          color="var(--money)"
          parts={[
            { label: "Members", value: d ? money(d.revenue.members) : waiting },
            { label: "Walk-ins", value: d ? money(d.revenue.walk_ins) : waiting },
            { label: "Trainers", value: d ? money(d.revenue.freelancers) : waiting },
          ]}
        />
      </div>
    </section>
  );
}
