"use client";

import * as React from "react";
import { Building2, CalendarClock, Clock3, Send, Smartphone, TriangleAlert, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/app/ui-bits";
import { Spin } from "@/components/app/loaders";
import { ApiError, errMsg } from "@/lib/api";
import { date, dateTime, money } from "@/lib/format";
import { APEX_CBE_ACCOUNT, PAY_METHODS, type PayMethod } from "@/lib/gym-signup";
import type { RenewalState, Transfer } from "@/lib/renewal";
import { cn } from "@/lib/utils";

const ICONS = { telebirr: Smartphone, cbe: Building2, other: Wallet };
const methodName = (key: string) => PAY_METHODS.find((m) => m.key === key)?.label ?? key;

export function countdown(state: RenewalState) {
  const left = state.days_left ?? 0;
  if (state.locked) return state.trial ? "Trial ended" : "Branch locked";
  if (left < 0) return state.lock_date ? `Overdue: locks on ${date(state.lock_date)}` : "Overdue";
  if (left === 0) return state.trial ? "Trial ends today" : "Due today";
  return `${left} ${left === 1 ? "day" : "days"} ${state.trial ? "of free trial left" : "left"}`;
}

/** What is owed (the amount comes from the server), where to send it, and the transaction number. */
export function RenewalForm({ state, onSubmit }: { state: RenewalState; onSubmit: (t: Transfer) => Promise<void> }) {
  const [method, setMethod] = React.useState<PayMethod>("telebirr");
  const [reference, setReference] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const meta = PAY_METHODS.find((m) => m.key === method)!;
  const urgent = state.locked || (state.days_left ?? 0) <= 3;
  const amount = state.pending?.amount ?? state.amount;
  const yearly = state.items.find((i) => i.kind === "yearly");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reference.trim()) return setError(`Enter the ${meta.refLabel.toLowerCase()}.`);
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ method, reference: reference.trim(), amount: state.amount });
      setReference("");
    } catch (err) {
      setError(err instanceof ApiError ? (err.field("reference") ?? err.field("amount") ?? errMsg(err)) : errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3">
        <div className={cn("flex-1 rounded-2xl border p-4", urgent ? "border-alert/45 bg-alert/12" : "border-money/45 bg-money/12")}>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {state.items.length > 1 ? "Amount to pay" : state.items[0]?.kind === "setup" ? "Setup fee" : "Yearly fee"}
          </p>
          <p className="mt-0.5 break-words font-display text-4xl font-semibold tabular-nums leading-tight">{money(amount)}</p>
          <p className={cn("mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", urgent ? "bg-alert/20 text-alert" : "bg-money/20 text-money")}>
            <CalendarClock className="size-3.5" /> {countdown(state)}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {state.trial ? (state.locked ? "The free trial ended on " : "Pay before the free trial ends on ") : (state.days_left ?? 0) < 0 ? "Was due on " : "Pay by "}
            <b className="text-foreground">{date(state.due_date)}</b>.
            {!state.trial && !state.locked && state.lock_date && (
              <>
                {" "}
                The branch stays open until <b className="text-foreground">{date(state.lock_date)}</b>, then locks if unpaid.
              </>
            )}
            {yearly?.period_start && ` Subscription ${date(yearly.period_start)} – ${date(yearly.period_end)}.`}
          </p>
          {state.items.length > 1 && (
            <ul className="mt-2 space-y-1 border-t border-dashed pt-2 text-xs">
              {state.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-2">
                  <span className="text-muted-foreground">{i.kind === "setup" ? "Setup fee" : "Yearly fee"}</span>
                  <span className="font-semibold tabular-nums">{money(i.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border bg-muted/40 px-4 py-2.5">
          <p className="text-xs text-muted-foreground">Apex Solution · CBE account</p>
          <p className="flex items-center justify-between gap-2 font-mono text-[15px] font-bold tracking-wider">
            {APEX_CBE_ACCOUNT}
            <CopyButton value={APEX_CBE_ACCOUNT} label="Copy account number" />
          </p>
        </div>
      </div>

      {state.pending ? (
        <div role="status" className="flex min-w-0 flex-col items-center justify-center gap-2.5 rounded-2xl border border-info/45 bg-info/10 p-5 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-info/20 text-info">
            <Clock3 className="size-6" />
          </span>
          <p className="font-display text-xl font-semibold uppercase">Waiting for approval</p>
          <p className="text-sm text-muted-foreground">
            {methodName(state.pending.method)} reference <b className="break-all font-mono text-foreground">{state.pending.reference}</b>
            <br />
            sent {dateTime(state.pending.submitted_at)}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {state.locked ? "The branch reopens as soon as Apex Solution approves it." : "Nothing else to do. The branch stays open while Apex Solution checks it."}
          </p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-3">
          {state.rejected_note && (
            <p role="alert" className="flex gap-2 rounded-xl border border-alert/45 bg-alert/10 px-3 py-2 text-xs leading-relaxed">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-alert" />
              <span>Last payment was rejected: {state.rejected_note}</span>
            </p>
          )}
          <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-3 gap-2">
            {PAY_METHODS.map((m) => {
              const Icon = ICONS[m.key];
              const on = method === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  title={m.short}
                  onClick={() => {
                    setMethod(m.key);
                    setError(null);
                  }}
                  className={cn(
                    "flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-xs font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    on ? "border-primary bg-primary/18 text-primary" : "text-muted-foreground hover:border-primary/50 hover:text-foreground",
                  )}
                >
                  <Icon className="size-5" /> {m.label}
                </button>
              );
            })}
          </div>
          <p className="-mt-1 text-center text-[11px] text-muted-foreground">{method === "cbe" ? "Commercial Bank of Ethiopia (CBE)" : meta.short}</p>
          <div className="space-y-1.5">
            <Label htmlFor="renew-ref">{meta.refLabel}</Label>
            <Input id="renew-ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder={meta.placeholder} autoComplete="off" maxLength={64} aria-invalid={error ? true : undefined} className="h-11 rounded-xl font-mono" />
            <p className={cn("text-[11px] leading-relaxed", error ? "text-alert" : "text-muted-foreground")} role={error ? "alert" : undefined}>
              {error ?? meta.hint.replace("above", "shown here")}
            </p>
          </div>
          <Button type="submit" disabled={busy} className="mt-auto h-11 rounded-xl text-sm font-bold">
            {busy ? <Spin /> : <Send />} {busy ? "Sending…" : `Send ${money(state.amount)} for approval`}
          </Button>
        </form>
      )}
    </div>
  );
}
