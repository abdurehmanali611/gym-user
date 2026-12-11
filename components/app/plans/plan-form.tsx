"use client";

import * as React from "react";
import { CalendarCheck, CalendarDays, CalendarRange, Layers, Pencil, Plus, Sun, Ticket, Users, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormRow } from "@/components/app/ui-bits";
import { Combobox } from "@/components/app/pickers";
import { DialogBody, FormButtons, FormError } from "@/components/app/section-kit";
import { api, errMsg } from "@/lib/api";
import { fieldErrors } from "@/lib/errors";
import { titleCase } from "@/lib/format";
import { CYCLES, WALKIN_HOURS, type Cycle, type Plan } from "@/lib/types";
import { cn } from "@/lib/utils";

/** How each billing cycle looks, what one of it is called and roughly how many days it lasts. */
export const CYCLE_LOOK: Record<Cycle, { icon: LucideIcon; color: string; per: string; days: number }> = {
  daily: { icon: Sun, color: "var(--money)", per: "day", days: 1 },
  weekly: { icon: CalendarDays, color: "var(--info)", per: "week", days: 7 },
  monthly: { icon: CalendarDays, color: "var(--primary)", per: "month", days: 30 },
  quarterly: { icon: Layers, color: "var(--people)", per: "quarter", days: 91 },
  yearly: { icon: CalendarCheck, color: "var(--pink)", per: "year", days: 365 },
};

export const ALL_CYCLES_ICON = CalendarRange;

export const hoursLabel = (h: number) => `${h} ${h === 1 ? "hour" : "hours"}`;

// A day is the 24-hour walk-in pass, so a membership starts at a week.
export const CYCLE_OPTIONS = CYCLES.filter((c) => c !== "daily").map((c) => ({ value: c, label: titleCase(c), hint: `Billed every ${CYCLE_LOOK[c].per}` }));

export function PlanForm({ plan, onClose, onSaved }: { plan: Plan | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = React.useState(plan?.name ?? "");
  // A plan stays what it was made as: a membership or a walk-in pass.
  const [walkin, setWalkin] = React.useState(Boolean(plan?.walkin_hours));
  const [hours, setHours] = React.useState<number>(plan?.walkin_hours ?? 3);
  const [cycle, setCycle] = React.useState<Cycle>(plan && plan.cycle !== "daily" ? plan.cycle : "monthly");
  const [price, setPrice] = React.useState(plan?.price ?? "");
  const [description, setDescription] = React.useState(plan?.description ?? "");
  const [active, setActive] = React.useState(plan?.is_active ?? true);
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    const body = { name: name.trim(), price, description, is_active: active, ...(walkin ? { walkin_hours: hours } : { cycle }) };
    try {
      if (plan) await api(`/plans/${plan.id}/`, { method: "PATCH", body });
      else await api("/plans/", { method: "POST", body });
      toast.success(walkin ? "Walk-in plan saved." : "Plan saved.");
      onSaved();
      onClose();
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      setError(Object.keys(fields).length ? null : errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogBody icon={plan ? Pencil : Plus} color="var(--lime)" title={plan ? "Edit plan" : "New plan"} description={walkin ? "The receptionist sells this pass at the desk. The price is in ETB, paid once." : "The price is in ETB and is charged once every billing cycle."}>
      <form onSubmit={save} className="grid gap-4">
        {!plan && (
          <div role="radiogroup" aria-label="Plan type" className="grid grid-cols-2 gap-2">
            {[
              { on: false, icon: Users, label: "Membership", hint: "Billed every cycle", color: "var(--lime)" },
              { on: true, icon: Ticket, label: "Walk-in pass", hint: "Paid once, few hours", color: "var(--orange)" },
            ].map((k) => (
              <button
                key={k.label}
                type="button"
                role="radio"
                aria-checked={walkin === k.on}
                style={{ ["--tile" as string]: k.color }}
                onClick={() => setWalkin(k.on)}
                className={cn("gym-press flex cursor-pointer items-center gap-2.5 rounded-2xl border p-3 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-ring", walkin === k.on ? "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_16%,transparent)]" : "bg-muted/30 hover:border-[var(--tile)]")}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--tile)_22%,transparent)] text-[var(--tile)]">
                  <k.icon className="size-4.5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{k.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{k.hint}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        <FormRow label="Plan name" htmlFor="pl-name" error={errors.name}>
          <Input id="pl-name" className="h-11 rounded-xl" placeholder={walkin ? "Half-day pass" : "Gold monthly"} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} required />
        </FormRow>
        {walkin ? (
          <FormRow label="How long the pass lasts" error={errors.walkin_hours}>
            <div role="radiogroup" aria-label="Pass length" className="grid grid-cols-4 gap-2">
              {WALKIN_HOURS.map((h) => (
                <button
                  key={h}
                  type="button"
                  role="radio"
                  aria-checked={hours === h}
                  disabled={Boolean(plan)}
                  onClick={() => setHours(h)}
                  className={cn("gym-press cursor-pointer rounded-xl border py-2.5 text-center outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed", hours === h ? "border-[var(--orange)] bg-[color-mix(in_oklab,var(--orange)_18%,transparent)]" : "bg-muted/30 hover:border-[var(--orange)] disabled:opacity-50")}
                >
                  <span className="block font-display text-2xl font-semibold leading-none tabular-nums">{h}</span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">hours</span>
                </button>
              ))}
            </div>
          </FormRow>
        ) : (
          <FormRow label="Billing cycle" htmlFor="pl-cycle" error={errors.cycle}>
            <Combobox id="pl-cycle" label="Billing cycle" value={cycle} onChange={(v) => setCycle(v as Cycle)} options={CYCLE_OPTIONS} searchPlaceholder="Search cycles…" />
          </FormRow>
        )}
        <FormRow label={walkin ? "Price (ETB per pass)" : `Price (ETB per ${CYCLE_LOOK[cycle].per})`} htmlFor="pl-price" error={errors.price}>
          <Input id="pl-price" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" className="h-14 rounded-xl font-display text-3xl font-semibold tabular-nums text-money md:text-3xl" value={price} onChange={(e) => setPrice(e.target.value)} required />
        </FormRow>
        <FormRow label="Description (optional)" htmlFor="pl-desc" error={errors.description} hint={`${description.length} of 240 characters`}>
          <Textarea id="pl-desc" rows={2} maxLength={240} className="rounded-xl" placeholder="What the plan includes" value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormRow>
        <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-sm", active ? "border-success/50 bg-success/10" : "bg-muted/40")}>
          <Checkbox checked={active} onCheckedChange={(c) => setActive(c === true)} className="size-4.5 border-foreground/60" />
          <span>
            <span className="font-semibold">Active</span>
            <span className="block text-xs text-muted-foreground">{walkin ? "The receptionist can sell it to walk-in clients." : "It can be assigned to members at registration."}</span>
          </span>
        </label>
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label={plan ? "Save changes" : "Create plan"} />
      </form>
    </DialogBody>
  );
}
