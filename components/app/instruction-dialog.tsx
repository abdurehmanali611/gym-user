"use client";

import * as React from "react";
import { CalendarClock, CalendarRange, Check, ClipboardList, DoorOpen, Gift, Minus, Percent, Plus, Trash2, Wallet, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { tint } from "@/components/app/chart-bits";
import { Spin } from "@/components/app/loaders";
import { Combobox, DatePicker } from "@/components/app/pickers";
import { FormError } from "@/components/app/section-kit";
import { FormRow } from "@/components/app/ui-bits";
import { api, errMsg } from "@/lib/api";
import { isoDay, money, titleCase } from "@/lib/format";
import { CYCLES, type Cycle, type Instruction, type Member, type Period } from "@/lib/types";
import { cn } from "@/lib/utils";

type PeriodForm = { key: number; start_date: string; end_date: string; amount: string; is_trial: boolean };

const CYCLE_HINT: Record<Cycle, string> = {
  daily: "A payment for each day",
  weekly: "Every 7 days",
  monthly: "Every month",
  quarterly: "Every 3 months",
  yearly: "Every 12 months",
};
const KINDS = [
  { trial: true, label: "Free trial", icon: Gift, color: "var(--success)" },
  { trial: false, label: "Discount", icon: Percent, color: "var(--orange)" },
];
const INPUT = "h-11 rounded-xl";

function Part({ title, icon: Icon, color, action, children }: { title: string; icon: LucideIcon; color: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="gym-chart rounded-2xl p-4" style={tint(color)}>
      <header className="mb-3.5 flex flex-wrap items-center gap-2.5">
        <span className="gym-tile-icon grid size-8 place-items-center rounded-xl">
          <Icon className="size-4" />
        </span>
        <h3 className="mr-auto text-base font-semibold uppercase leading-none">{title}</h3>
        {action}
      </header>
      <div>{children}</div>
    </section>
  );
}

/** An amount of money, with the currency inside the field. */
function Money({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-money">ETB</span>
      <Input id={id} type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" className={cn(INPUT, "pl-12 font-semibold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none")} value={value} onChange={(e) => onChange(e.target.value)} required />
    </div>
  );
}

/** A small whole number of days, typed or stepped. */
function Days({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const n = Number(value) || 0;
  const STEP = "gym-press size-11 shrink-0 rounded-xl";
  return (
    <div className="flex gap-1.5">
      <Button type="button" variant="outline" size="icon" aria-label={`One day less: ${label}`} className={STEP} disabled={n <= 0} onClick={() => onChange(String(n - 1))}>
        <Minus />
      </Button>
      <Input id={id} type="number" inputMode="numeric" min="0" step="1" className={cn(INPUT, "min-w-0 text-center font-semibold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none")} value={value} onChange={(e) => onChange(e.target.value)} required />
      <Button type="button" variant="outline" size="icon" aria-label={`One day more: ${label}`} className={STEP} onClick={() => onChange(String(n + 1))}>
        <Plus />
      </Button>
    </div>
  );
}

type Props = { member: Member; instruction: Instruction | null; open: boolean; onOpenChange: (o: boolean) => void; onSaved: () => void };

/** Create or edit a member's payment instruction, with trial / discount periods. */
export function InstructionDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* A stray click outside must not throw away what was changed. */}
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="flex max-h-[94dvh] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-2xl">
        {/* mounted only while open, so it always starts from the saved instruction */}
        <InstructionForm {...rest} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function InstructionForm({ member, instruction, onClose, onSaved }: { member: Member; instruction: Instruction | null; onClose: () => void; onSaved: () => void }) {
  const [cycle, setCycle] = React.useState<Cycle>(instruction?.billing_cycle ?? "monthly");
  const [amount, setAmount] = React.useState(instruction?.amount ?? "");
  const [prepay, setPrepay] = React.useState(instruction?.is_prepayment ?? true);
  const [askDays, setAskDays] = React.useState(String(instruction?.start_ask_days ?? 5));
  const [grace, setGrace] = React.useState(String(instruction?.grace_days ?? 0));
  const [periods, setPeriods] = React.useState<PeriodForm[]>(() => (instruction?.periods ?? []).map((p: Period, i) => ({ key: i, start_date: p.start_date, end_date: p.end_date, amount: p.amount, is_trial: p.is_trial })));
  const nextKey = React.useRef(periods.length);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const upd = (key: number, patch: Partial<PeriodForm>) => setPeriods((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  function addPeriod() {
    const today = isoDay(new Date());
    setPeriods((ps) => [...ps, { key: nextKey.current++, start_date: today, end_date: today, amount: "", is_trial: true }]);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (periods.some((p) => !p.is_trial && !(Number(p.amount) > 0))) return setError("Enter an amount above zero for each discount.");
    setBusy(true);
    const body = {
      member: member.id,
      billing_cycle: cycle,
      amount,
      is_prepayment: prepay,
      start_ask_days: Number(askDays),
      grace_days: Number(grace),
      // A trial is free; only a discount carries an amount.
      periods: periods.map((p) => ({ start_date: p.start_date, end_date: p.end_date, is_trial: p.is_trial, amount: p.is_trial ? "0" : p.amount })),
    };
    try {
      if (instruction) await api(`/payment-instructions/${instruction.id}/`, { method: "PATCH", body });
      else await api("/payment-instructions/", { method: "POST", body });
      toast.success("Payment instruction saved.");
      onSaved();
      onClose();
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  const days = (v: string) => `${Number(v) || 0} ${Number(v) === 1 ? "day" : "days"}`;
  const summary: { label: string; value: string; icon: LucideIcon; color: string }[] = [
    { label: `${titleCase(cycle)} · ${prepay ? "prepaid" : "paid after"}`, value: amount ? money(amount) : "—", icon: Wallet, color: "var(--money)" },
    { label: "Request opens", value: `${days(askDays)} before`, icon: CalendarClock, color: "var(--info)" },
    { label: "Door refuses", value: Number(grace) ? `After ${days(grace)} grace` : "Right at the deadline", icon: DoorOpen, color: "var(--alert)" },
  ];

  return (
    <>
      <DialogHeader className="border-b bg-linear-to-r from-info/18 via-people/8 to-transparent px-5 py-4 text-left">
        <DialogTitle className="flex items-center gap-3 pr-8 text-2xl font-semibold uppercase">
          <span className="gym-tile-icon grid size-11 shrink-0 place-items-center rounded-2xl" style={tint("var(--info)")}>
            <ClipboardList className="size-5" />
          </span>
          {instruction ? "Update instruction" : "Set up instruction"}
        </DialogTitle>
        <DialogDescription>
          What <span className="font-semibold text-foreground">{member.full_name}</span> agreed to pay, and when.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 *:shrink-0 sm:p-5">
          <div className="grid gap-2.5 sm:grid-cols-3" aria-live="polite">
            {summary.map((s) => (
              <div key={s.color} style={tint(s.color)} className="gym-tile flex items-center gap-2.5 rounded-2xl p-3">
                <span className="gym-tile-icon grid size-9 shrink-0 place-items-center rounded-xl">
                  <s.icon className="size-4.5" />
                </span>
                <span className="relative min-w-0">
                  <span className="block truncate text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">{s.label}</span>
                  <span className="block break-words text-sm font-semibold leading-tight">{s.value}</span>
                </span>
              </div>
            ))}
          </div>

          <Part title="Agreement" icon={Wallet} color="var(--money)">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormRow label="Billing cycle" htmlFor="pi-cycle">
                <Combobox id="pi-cycle" label="Billing cycle" value={cycle} onChange={(v) => setCycle(v as Cycle)} searchPlaceholder="Search cycles…" options={CYCLES.map((c) => ({ value: c, label: titleCase(c), hint: CYCLE_HINT[c] }))} />
              </FormRow>
              <FormRow label="Amount per cycle" htmlFor="pi-amount">
                <Money id="pi-amount" value={amount} onChange={setAmount} />
              </FormRow>
              <FormRow label="Ask days before deadline" htmlFor="pi-ask" hint="When the payment request opens.">
                <Days id="pi-ask" label="ask days" value={askDays} onChange={setAskDays} />
              </FormRow>
              <FormRow label="Grace days" htmlFor="pi-grace" hint="Allowed after the deadline before the door refuses.">
                <Days id="pi-grace" label="grace days" value={grace} onChange={setGrace} />
              </FormRow>
              <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 transition-colors sm:col-span-2", prepay && "border-success/50 bg-success/10")}>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">Prepaid</span>
                  <span className="block text-xs text-muted-foreground">{prepay ? "Paid before each cycle starts." : "Paid after the cycle has been used."}</span>
                </span>
                <Switch checked={prepay} onCheckedChange={setPrepay} aria-label="Prepaid" />
              </label>
            </div>
          </Part>

          <Part
            title="Trials and discounts"
            icon={CalendarRange}
            color="var(--people)"
            action={
              <Button type="button" variant="outline" size="sm" className="gym-press rounded-lg" onClick={addPeriod}>
                <Plus /> Add period
              </Button>
            }
          >
            {periods.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[color-mix(in_oklab,var(--tile)_40%,var(--border))] px-4 py-6 text-center text-sm text-muted-foreground">No special periods. The full amount applies.</p>
            ) : (
              <ul className="grid gap-3">
                {periods.map((p, i) => {
                  const kind = KINDS.find((k) => k.trial === p.is_trial)!;
                  return (
                    <li key={p.key} style={tint(kind.color)} className="gym-row gym-fade-in grid gap-3 rounded-2xl p-3.5">
                      <div className="relative flex items-center justify-center px-12">
                        <div role="radiogroup" aria-label={`Kind of period ${i + 1}`} className="grid w-full max-w-sm grid-cols-2 gap-2">
                          {KINDS.map((k) => {
                            const on = k.trial === p.is_trial;
                            return (
                              <label
                                key={k.label}
                                style={tint(k.color)}
                                className={cn(
                                  "gym-press flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 px-2 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
                                  on ? "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_18%,transparent)]" : "border-border text-muted-foreground hover:border-[color-mix(in_oklab,var(--tile)_55%,transparent)] hover:text-foreground",
                                )}
                              >
                                <input type="radio" name={`pi-kind-${p.key}`} checked={on} onChange={() => upd(p.key, { is_trial: k.trial, amount: "" })} className="sr-only" />
                                <span aria-hidden className={cn("grid size-4.5 shrink-0 place-items-center rounded-full border-2", on ? "border-[var(--tile)]" : "border-muted-foreground/50")}>
                                  {on && <span className="size-2 rounded-full bg-[var(--tile)]" />}
                                </span>
                                <k.icon className="size-4 shrink-0 text-[var(--tile)]" />
                                <span className="truncate text-sm font-semibold">{k.label}</span>
                              </label>
                            );
                          })}
                        </div>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove period ${i + 1}`} className="absolute right-0 size-10 rounded-xl text-destructive hover:bg-destructive/15 hover:text-destructive" onClick={() => setPeriods((ps) => ps.filter((x) => x.key !== p.key))}>
                          <Trash2 />
                        </Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <FormRow label="Starts" htmlFor={`pi-from-${p.key}`}>
                          <DatePicker id={`pi-from-${p.key}`} label="Start date" className="w-full" value={p.start_date} onChange={(d) => upd(p.key, { start_date: d, end_date: p.end_date < d ? d : p.end_date })} />
                        </FormRow>
                        <FormRow label="Ends" htmlFor={`pi-to-${p.key}`}>
                          <DatePicker id={`pi-to-${p.key}`} label="End date" className="w-full" value={p.end_date} min={p.start_date} onChange={(d) => upd(p.key, { end_date: d })} />
                        </FormRow>
                        <FormRow label="Amount" htmlFor={`pi-sum-${p.key}`}>
                          {p.is_trial ? (
                            <p id={`pi-sum-${p.key}`} className="flex h-11 items-center justify-center rounded-xl border border-success/40 bg-success/10 text-sm font-bold uppercase tracking-wide text-success">
                              Free
                            </p>
                          ) : (
                            <Money id={`pi-sum-${p.key}`} value={p.amount} onChange={(v) => upd(p.key, { amount: v })} />
                          )}
                        </FormRow>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Part>
        </div>

        <footer className="grid gap-2.5 border-t bg-muted/30 px-4 py-3 sm:px-5">
          <FormError message={error} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl px-5" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="gym-press h-11 rounded-xl px-5 font-semibold" disabled={busy}>
              {busy ? <Spin /> : <Check />} {busy ? "Saving…" : "Save instruction"}
            </Button>
          </div>
        </footer>
      </form>
    </>
  );
}
