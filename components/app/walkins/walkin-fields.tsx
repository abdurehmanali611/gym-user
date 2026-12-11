"use client";

import * as React from "react";
import { Ticket, UserRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { MethodPicker } from "@/components/app/method-picker";
import { isValidPhoneNumber, PhoneField } from "@/components/app/phone-field";
import { FormRow } from "@/components/app/ui-bits";
import { api, ApiError, type Page } from "@/lib/api";
import { DESK_METHODS } from "@/lib/pay-methods";
import { hoursLabel } from "@/components/app/plans/plan-form";
import { money } from "@/lib/format";
import type { Plan, WalkIn } from "@/lib/types";
import { cn } from "@/lib/utils";

const GREEN = "var(--primary)";
const BLUE = "var(--page, var(--info))";

export const BLANK = { full_name: "", phone: "", amount: "", method: "cash", reference: "", plan: "" };
export type Draft = typeof BLANK;

/** A walk-in as it is being typed, with what is wrong with each field. */
export function useDraft(start: Draft) {
  const [form, setForm] = React.useState(start);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  // Typing in a field withdraws what was said about it.
  const set = (k: keyof Draft, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: "" } : e));
  };
  /** True when the draft may be sent. */
  function check(phoneToo = true) {
    const bad = phoneToo && form.phone && !isValidPhoneNumber(form.phone);
    setErrors(bad ? { phone: "Enter a complete phone number, or leave it empty." } : {});
    return !bad;
  }
  /** Puts the server's complaints beside their fields. */
  function refuse(err: unknown) {
    if (!(err instanceof ApiError) || !err.errors) return;
    const m: Record<string, string> = {};
    for (const [k, v] of Object.entries(err.errors)) m[k] = Array.isArray(v) ? v.join(" ") : String(v);
    setErrors(m);
  }
  return { form, setForm, set, errors, check, refuse };
}

/** The amounts taken most often lately, so the usual fee is one tap. */
export function useUsualAmounts() {
  const [rows, setRows] = React.useState<WalkIn[]>([]);
  const [tick, setTick] = React.useState(0);
  const reload = React.useCallback(() => setTick((n) => n + 1), []);
  React.useEffect(() => {
    let off = false;
    // Only a shortcut: if it cannot be read, the amount is simply typed.
    api<Page<WalkIn>>("/walk-ins/")
      .then((p) => !off && setRows(p.results))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [tick]);
  const seen = new Map<number, number>();
  for (const w of rows) seen.set(Number(w.amount), (seen.get(Number(w.amount)) ?? 0) + 1);
  const amounts = [...seen].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => n).sort((a, b) => a - b);
  return { amounts, reload };
}

/** The walk-in plans on offer, as the manager made them. */
export function useWalkInPlans() {
  const [plans, setPlans] = React.useState<Plan[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    let off = false;
    api<Page<Plan>>("/plans/", { params: { kind: "walkin", page: 1 } })
      .then((p) => !off && setPlans(p.results.filter((x) => x.is_active).sort((a, b) => (a.walkin_hours ?? 0) - (b.walkin_hours ?? 0))))
      .catch(() => !off && setFailed(true));
    return () => {
      off = true;
    };
  }, []);
  return { plans, failed };
}

/** The pass is chosen, not priced: each walk-in plan is a card showing its length and its price. */
function PlanChoice({ plans, failed, value, error, onPick }: { plans: Plan[] | null; failed: boolean; value: string; error?: string; onPick: (p: Plan) => void }) {
  return (
    <div className="grid gap-2">
      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Choose the pass</span>
      {!plans ? (
        <p className="rounded-2xl border border-dashed p-4 text-center text-sm text-muted-foreground">{failed ? "The walk-in plans could not be loaded." : "Loading the plans…"}</p>
      ) : plans.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-4 text-center text-sm text-muted-foreground">No walk-in plan is on offer. Ask the manager to add one in Plans.</p>
      ) : (
        <div role="radiogroup" aria-label="Walk-in plan" className="grid grid-cols-2 gap-2">
          {plans.map((p, i) => {
            const on = value === String(p.id);
            // Green and the page's blue take turns, each fading into the other.
            const [color, other] = i % 2 ? [BLUE, GREEN] : [GREEN, BLUE];
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={on}
                style={{ ...tint(color), "--other": other } as React.CSSProperties}
                onClick={() => onPick(p)}
                className={cn(
                  "gym-press relative cursor-pointer overflow-hidden rounded-2xl border border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_26%,var(--card)),var(--card)_52%,color-mix(in_oklab,var(--other)_24%,var(--card)))] p-3 text-left outline-none transition hover:border-[var(--tile)] focus-visible:ring-2 focus-visible:ring-ring",
                  on && "border-[var(--tile)] shadow-[0_14px_28px_-16px_var(--tile)] ring-2 ring-[var(--tile)]",
                )}
              >
                <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
                <span className="flex items-baseline gap-1">
                  <span className="font-display text-3xl font-semibold leading-none tabular-nums text-[var(--tile)]">{p.walkin_hours}</span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{p.walkin_hours === 1 ? "hour" : "hours"}</span>
                </span>
                <span className="mt-1 block truncate text-xs font-semibold" title={p.name}>{p.name}</span>
                <span className="block font-display text-base font-semibold tabular-nums text-[var(--other)]">{money(p.price)}</span>
              </button>
            );
          })}
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** Amount, how it was paid and who came in. `ids` keeps two copies of the fields apart. With `walkInPlans`
 *  the amount is the chosen plan's price instead of being typed. */
export function WalkInFields({ ids, draft, amounts, walkInPlans }: { ids: string; draft: ReturnType<typeof useDraft>; amounts: number[]; walkInPlans?: ReturnType<typeof useWalkInPlans> }) {
  const { form, set, errors } = draft;
  const method = DESK_METHODS.find((m) => m.key === form.method) ?? DESK_METHODS[0];
  const amount = Number(form.amount);
  const field = "h-11 rounded-xl";

  return (
    <>
      {walkInPlans && (
        <PlanChoice
          plans={walkInPlans.plans}
          failed={walkInPlans.failed}
          value={form.plan}
          error={errors.plan}
          onPick={(p) => {
            set("plan", String(p.id));
            set("amount", String(Number(p.price)));
          }}
        />
      )}
      {walkInPlans ? (
        form.plan && (
          <p style={tint("var(--money)")} className="gym-tile flex items-center justify-between rounded-2xl px-4 py-3 text-sm">
            <span className="relative flex items-center gap-2 font-semibold">
              <Ticket className="size-4 text-[var(--tile)]" /> To collect
            </span>
            <span className="relative font-display text-2xl font-semibold tabular-nums text-[var(--tile)]">{money(form.amount)}</span>
          </p>
        )
      ) : (
      <div style={tint("var(--money)")} className="gym-tile rounded-2xl p-3.5">
        <label htmlFor={`${ids}a`} className="relative block text-center text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          Amount paid
        </label>
        <div className="relative mt-1 flex items-end justify-center gap-2">
          <span className="pb-2 text-sm font-bold text-muted-foreground">ETB</span>
          <input
            id={`${ids}a`}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="0"
            required
            value={form.amount}
            onChange={(e) => set("amount", e.target.value)}
            className="w-40 border-b-2 border-dashed border-[color-mix(in_oklab,var(--tile)_55%,transparent)] bg-transparent text-center font-display text-5xl font-semibold tabular-nums text-[var(--tile)] outline-none [appearance:textfield] placeholder:text-muted-foreground/50 focus:border-solid focus:border-[var(--tile)] [&::-webkit-inner-spin-button]:appearance-none"
          />
        </div>
        {amounts.length > 0 && (
          <div role="group" aria-label="Usual amounts" className="relative mt-3 flex flex-wrap justify-center gap-2">
            {amounts.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={amount === n}
                onClick={() => set("amount", String(n))}
                className={cn(
                  "gym-press cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold tabular-nums outline-none transition focus-visible:ring-2 focus-visible:ring-ring",
                  amount === n ? "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_24%,transparent)] text-foreground" : "bg-card/70 text-muted-foreground hover:border-[var(--tile)] hover:text-foreground",
                )}
              >
                {n.toLocaleString("en-US")}
              </button>
            ))}
          </div>
        )}
        {errors.amount && (
          <p role="alert" className="relative mt-2 text-center text-xs text-destructive">
            {errors.amount}
          </p>
        )}
      </div>
      )}

      <MethodPicker value={form.method} onChange={(v) => set("method", v)} />
      {form.method !== "cash" && (
        <FormRow label={`${method.label} reference number`} error={errors.reference} htmlFor={`${ids}r`} hint="Each reference can be used only once.">
          <Input id={`${ids}r`} className={cn(field, "gym-fade-in font-mono")} placeholder="Transaction number" autoComplete="off" value={form.reference} onChange={(e) => set("reference", e.target.value)} required />
        </FormRow>
      )}
      <FormRow label="Name (optional)" error={errors.full_name} htmlFor={`${ids}n`}>
        <div className="relative">
          <UserRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input id={`${ids}n`} className={cn(field, "pl-10")} placeholder="Who is coming in" autoComplete="off" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} />
        </div>
      </FormRow>
      <FormRow label="Phone (optional)" error={errors.phone} htmlFor={`${ids}p`}>
        <PhoneField id={`${ids}p`} value={form.phone} onChange={(v) => set("phone", v)} />
      </FormRow>
    </>
  );
}
