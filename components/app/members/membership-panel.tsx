"use client";

import * as React from "react";
import { Activity, CalendarClock, CalendarDays, Check, DoorClosed, Hourglass, ReceiptText, ShieldAlert, ShieldCheck, Wallet, type LucideIcon } from "lucide-react";
import { tint } from "@/components/app/chart-bits";
import { GREEN, Hollow, Panel, Ring, WARM } from "@/components/app/trainers/showcase";
import { ErrorBox, Loading, StatusBadge } from "@/components/app/ui-bits";
import type { FetchState } from "@/hooks/use-fetch";
import { date, isoDay, money, titleCase } from "@/lib/format";
import type { PaymentStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const ALERT = "var(--alert)";

type Step = { label: string; day: string; icon: LucideIcon; color: string };

/** The dates of a cycle in the order they fall; those already reached are lit and ticked. */
function Journey({ steps, today }: { steps: Step[]; today: string }) {
  return (
    <ol aria-label="Key dates of this cycle" className="grid gap-3 sm:grid-flow-col sm:auto-cols-fr sm:gap-0">
      {steps.map((s, i) => {
        const reached = s.day.slice(0, 10) <= today;
        const nextReached = i + 1 < steps.length && steps[i + 1].day.slice(0, 10) <= today;
        return (
          <li key={s.label} style={tint(s.color)} className="relative flex items-center gap-3 sm:flex-col sm:gap-2 sm:text-center">
            {i + 1 < steps.length && <span aria-hidden className={cn("absolute left-1/2 top-[1.35rem] hidden h-1 w-full rounded-full sm:block", nextReached ? "bg-[var(--tile)] opacity-60" : "bg-foreground/10")} />}
            <span className={cn("relative grid size-11 shrink-0 place-items-center rounded-full border-2 border-[var(--tile)]", reached ? "bg-[var(--tile)] text-[#08110e] shadow-[0_0_20px_-2px_var(--tile)]" : "bg-card text-[var(--tile)]")}>
              <s.icon className="size-5" />
              {reached && (
                <span className="absolute -right-1 -top-1 grid size-4.5 place-items-center rounded-full bg-foreground text-background">
                  <Check className="size-3" />
                </span>
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{s.label}</span>
              <span className="block text-sm font-semibold tabular-nums">{date(s.day)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Where a member's current cycle stands: what they owe, how long is left and what happens when. */
export function MembershipPanel({ status, plan }: { status: FetchState<PaymentStatus>; plan: string | null }) {
  const [today] = React.useState(() => isoDay(new Date()));
  const st = status.data?.status as Record<string, string | number | boolean | null> | undefined;
  // With no payment instruction, the server sends only whether the door is blocked: there is no phase.
  const unset = Boolean(st && (st.needs_setup || !st.phase || st.phase === "none"));
  const blocked = Boolean(st?.blocked);
  const waiting = Boolean(st?.awaiting_approval);
  const daysLeft = typeof st?.days_left === "number" ? st.days_left : null;
  const overdue = daysLeft !== null && daysLeft < 0;
  const cycleDays = st?.cycle_start && st?.cycle_end ? Math.max(1, Math.round((new Date(String(st.cycle_end)).getTime() - new Date(String(st.cycle_start)).getTime()) / 86400000)) : null;
  const color = blocked || overdue ? ALERT : GREEN;

  const steps = (
    [
      { label: "Cycle starts", day: st?.cycle_start, icon: CalendarDays, color: GREEN },
      { label: "Request opens", day: st?.ask_opens_on ?? st?.next_ask_opens_on, icon: ReceiptText, color: GREEN },
      { label: "Payment due", day: st?.due_on ?? st?.next_due_on, icon: CalendarClock, color: WARM },
      { label: "Door blocks", day: st?.blocked_from, icon: DoorClosed, color: ALERT },
      { label: "Cycle ends", day: st?.cycle_end, icon: Hourglass, color: WARM },
    ] as const
  )
    .flatMap((s) => (s.day ? [{ ...s, day: String(s.day) }] : []))
    .sort((a, b) => a.day.localeCompare(b.day));

  return (
    <Panel
      title="Membership"
      subtitle="Where their current cycle stands"
      icon={Activity}
      color={GREEN}
      aside={st && <StatusBadge status={unset ? "none" : String(st.phase)} label={unset ? "No instruction" : titleCase(String(st.phase))} />}
    >
      {status.error ? (
        <ErrorBox message={status.error} onRetry={status.reload} />
      ) : !st ? (
        <Loading compact />
      ) : unset ? (
        <Hollow icon={Wallet} title="No payment instruction yet" hint="Set one up under Billing so payments can be requested." />
      ) : (
        <div className="grid gap-5">
          <div style={tint(color)} className="relative grid items-center gap-5 overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[linear-gradient(120deg,color-mix(in_oklab,var(--tile)_30%,var(--card)),var(--card)_75%)] p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-6">
            <Wallet aria-hidden className="pointer-events-none absolute -bottom-8 left-1/2 size-40 -rotate-12 text-[var(--tile)] opacity-[0.08]" />
            <div className="relative min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{plan ?? "Membership"} · amount per cycle</p>
              <p className="mt-1 break-words font-display text-5xl font-semibold leading-none tabular-nums sm:text-6xl">{money(st.amount as string)}</p>
              {st.cycle_start && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {date(st.cycle_start as string)} – {date(st.cycle_end as string)}
                </p>
              )}
              <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[color-mix(in_oklab,var(--tile)_55%,transparent)] bg-[color-mix(in_oklab,var(--tile)_20%,var(--card))] px-3.5 py-1.5 text-sm font-semibold">
                {blocked ? <ShieldAlert className="size-4.5 text-[var(--tile)]" /> : <ShieldCheck className="size-4.5 text-[var(--tile)]" />}
                {blocked ? "The door denies entry" : "The door lets them in"}
              </p>
              {waiting && <p className="mt-2 text-xs font-semibold text-info">A payment is waiting for approval.</p>}
            </div>
            <div className="relative justify-self-center">
              <Ring
                value={overdue ? 100 : daysLeft !== null && cycleDays ? Math.round((daysLeft / cycleDays) * 100) : 0}
                center={daysLeft === null ? "—" : Math.abs(daysLeft)}
                label={overdue ? "Days overdue" : "Days left"}
                note={cycleDays ? `${cycleDays}-day cycle` : undefined}
                color={color}
                size="size-36"
              />
            </div>
          </div>
          {steps.length > 0 && <Journey steps={steps} today={today} />}
        </div>
      )}
    </Panel>
  );
}
