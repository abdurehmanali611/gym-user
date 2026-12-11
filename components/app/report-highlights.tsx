"use client";

import * as React from "react";
import { Banknote, DoorClosed, DoorOpen, Dumbbell, HandCoins, Landmark, Smartphone, Timer, UserPlus, Wallet, type LucideIcon } from "lucide-react";
import { DatePicker } from "@/components/app/pickers";
import { ErrorBox } from "@/components/app/ui-bits";
import { useFetch } from "@/hooks/use-fetch";
import { isoDay, money } from "@/lib/format";
import type { Summary } from "@/lib/types";
import { cn } from "@/lib/utils";

type Highlight = { label: string; note: string; section: string; icon: LucideIcon; value: (d: Summary) => string };

const count = (n: number) => n.toLocaleString("en-US");

const method = (d: Summary, key: string) => money(d.revenue.by_method[key] ?? 0);

// Every card is a figure of the one chosen day.
const HIGHLIGHTS: Highlight[] = [
  { label: "Revenue", note: "Collected that day", section: "cashbook", icon: Banknote, value: (d) => money(d.revenue.total) },
  { label: "New members", note: "Registered that day", section: "members", icon: UserPlus, value: (d) => count(d.members.new) },
  { label: "Check-ins", note: "Let in at the door", section: "attendance", icon: DoorOpen, value: (d) => count(d.attendance.allowed) },
  { label: "Walk-ins", note: "Day visitor fees", section: "walk-ins", icon: Timer, value: (d) => money(d.revenue.walk_ins) },
  { label: "Member payments", note: "Collected from members", section: "payments", icon: Wallet, value: (d) => money(d.revenue.members) },
  { label: "Trainer payments", note: "From freelance trainers", section: "trainers", icon: Dumbbell, value: (d) => money(d.revenue.freelancers) },
  { label: "Refused", note: "Turned away at the door", section: "attendance", icon: DoorClosed, value: (d) => count(d.attendance.denied) },
  { label: "Cash", note: "Paid in cash", section: "payments", icon: HandCoins, value: (d) => method(d, "cash") },
  { label: "Telebirr", note: "Paid by Telebirr", section: "payments", icon: Smartphone, value: (d) => method(d, "telebirr") },
  { label: "CBE", note: "Paid through CBE", section: "payments", icon: Landmark, value: (d) => method(d, "cbe") },
];

/** What happened in the branch on one day, in a row that scrolls sideways. Picking a card opens its report. */
export function ReportHighlights({ sections, onPick }: { sections: string[]; onPick: (section: string) => void }) {
  const [day, setDay] = React.useState(() => isoDay(new Date()));
  const summary = useFetch<Summary>("/reports/summary/", { from: day, to: day });
  const row = React.useRef<HTMLDivElement>(null);
  const failed = Boolean(summary.error);

  // There is no scrollbar, so the mouse wheel moves the row sideways (swiping works by itself).
  React.useEffect(() => {
    const el = row.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      // At either end the wheel goes back to scrolling the page.
      if (e.deltaY < 0 ? el.scrollLeft <= 0 : el.scrollLeft + el.clientWidth >= el.scrollWidth - 1) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [failed]);

  return (
    <section aria-label="Highlights of the day" className="mb-6">
      <h1 className="sr-only">Reports</h1>
      <div className="mb-3 flex justify-end">
        <DatePicker label="Day shown in the highlights" value={day} onChange={setDay} max={isoDay(new Date())} />
      </div>
      {summary.error ? (
        <ErrorBox message={summary.error} onRetry={summary.reload} />
      ) : (
        <div ref={row} className={cn("flex gap-3 overflow-x-auto py-0.5 transition-opacity [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", summary.loading && "opacity-60")}>
          {HIGHLIGHTS.map((h, i) => {
            const open = sections.includes(h.section);
            return (
              <button
                key={h.label}
                type="button"
                disabled={!open}
                onClick={() => onPick(h.section)}
                style={{ "--tile": i % 2 ? "var(--page, var(--info))" : "var(--primary)" } as React.CSSProperties}
                className="gym-press w-56 shrink-0 cursor-pointer rounded-2xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-[linear-gradient(140deg,color-mix(in_oklab,var(--tile)_24%,var(--card)),var(--card)_75%)] p-4 text-left outline-none transition-colors hover:border-[var(--tile)] focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
              >
                <span className="flex items-center gap-2.5">
                  <span className="gym-dot grid size-10 shrink-0 place-items-center rounded-xl">
                    <h.icon className="size-5" />
                  </span>
                  <span className="min-w-0 truncate text-xs font-bold uppercase tracking-wider">{h.label}</span>
                </span>
                <span className="mt-3 block truncate font-display text-3xl font-bold tabular-nums leading-none">{summary.data ? h.value(summary.data) : "…"}</span>
                <span className="mt-1.5 block truncate text-xs text-muted-foreground">{h.note}</span>
              </button>
            );
          })}
        </div>
      )}
      {/* Parts the day's figures from the report below. */}
      <div role="separator" className="mt-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-linear-to-r from-transparent to-primary/70" />
        <span aria-hidden className="size-2 rotate-45 rounded-[2px] bg-primary" />
        <span aria-hidden className="size-2 rotate-45 rounded-[2px] bg-[var(--page,var(--info))]" />
        <span className="h-px flex-1 bg-linear-to-l from-transparent to-[var(--page,var(--info))]" />
      </div>
    </section>
  );
}
