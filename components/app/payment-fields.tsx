"use client";

import { Building2, CalendarClock, Smartphone, Wallet } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SIGNUP_FIELD, SIGNUP_HINT, SIGNUP_LABEL } from "@/components/app/signup-ui";
import { CopyButton } from "@/components/app/ui-bits";
import { APEX_CBE_ACCOUNT, PAY_METHODS, type PayMethod } from "@/lib/gym-signup";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";

const ICONS = { telebirr: Smartphone, cbe: Building2, other: Wallet };

export type PaymentValues = { method: PayMethod; reference: string };

/** The setup fee to pay now (from the pricing catalog), where to pay it, the channel and the reference. */
export function PaymentFields({
  value,
  onChange,
  setupFee,
  yearlyFee,
  errors = {},
}: {
  value: PaymentValues;
  onChange: (v: PaymentValues) => void;
  setupFee: number;
  yearlyFee: number;
  errors?: Record<string, string | undefined>;
}) {
  const meta = PAY_METHODS.find((m) => m.key === value.method)!;

  return (
    <div className="flex flex-col gap-[clamp(0.75rem,2.4vh,1.25rem)]">
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
        <div className="grid sm:grid-cols-[1.25fr_1fr]">
          <div className="bg-[oklch(0.76_0.13_75/0.1)] px-5 py-[clamp(0.6rem,2vh,1.1rem)]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[oklch(0.9_0.09_85)]">Setup fee · pay now</p>
            <p className="text-[1.75rem] font-extrabold tabular-nums leading-tight text-white">{money(setupFee)}</p>
          </div>
          <div className="border-white/10 px-5 py-[clamp(0.6rem,2vh,1.1rem)] max-sm:border-t sm:border-l">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/50">
              <CalendarClock className="size-3.5" /> Yearly fee · later
            </p>
            <p className="text-xl font-bold tabular-nums leading-tight text-white/75">{money(yearlyFee)}</p>
            <p className={SIGNUP_HINT}>Due at the end of the year.</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-dashed border-white/15 bg-black/20 px-5 py-2">
          <p className="text-[13px] text-white/60">Apex Solution · CBE account</p>
          <p className="flex items-center gap-1 font-mono text-[15px] font-bold tracking-wider text-white">
            {APEX_CBE_ACCOUNT}
            <CopyButton value={APEX_CBE_ACCOUNT} label="Copy account number" />
          </p>
        </div>
      </div>

      <div role="radiogroup" aria-label="Payment channel" className="grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1">
        {PAY_METHODS.map((m) => {
          const Icon = ICONS[m.key];
          const on = value.method === m.key;
          return (
            <button
              key={m.key}
              type="button"
              role="radio"
              aria-checked={on}
              title={m.short}
              onClick={() => onChange({ ...value, method: m.key })}
              className={cn(
                "flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-bold outline-none transition focus-visible:ring-2 focus-visible:ring-white/60 [@media(max-height:640px)]:h-10",
                on ? "bg-white text-[oklch(0.22_0.05_265)] shadow" : "text-white/65 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="size-4" /> {m.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pay-ref" className={SIGNUP_LABEL}>
          {meta.refLabel}
        </Label>
        <Input
          id="pay-ref"
          className={cn(SIGNUP_FIELD, "font-mono")}
          value={value.reference}
          onChange={(e) => onChange({ ...value, reference: e.target.value })}
          placeholder={meta.placeholder}
          autoComplete="off"
          maxLength={64}
          aria-invalid={errors.reference ? true : undefined}
        />
        {errors.reference ? <p className="text-xs text-red-300">{errors.reference}</p> : <p className={SIGNUP_HINT}>{meta.hint}</p>}
      </div>
    </div>
  );
}
