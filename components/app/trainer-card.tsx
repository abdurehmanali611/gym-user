"use client";

import * as React from "react";
import { toast } from "sonner";
import { ArrowRight, Award, Check, Dumbbell, Phone, Repeat, UserRoundPlus, UserRoundX, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tint } from "@/components/app/chart-bits";
import { Spin } from "@/components/app/loaders";
import { Combobox } from "@/components/app/pickers";
import { PersonAvatar } from "@/components/app/section-kit";
import { Count, Hollow, Panel, WARM } from "@/components/app/trainers/showcase";
import { useFetch } from "@/hooks/use-fetch";
import { api, errMsg, type Page } from "@/lib/api";
import type { Member, TrainerOption } from "@/lib/types";
import { cn } from "@/lib/utils";

const PILL = "inline-flex items-center gap-1.5 rounded-full border bg-card/70 px-3 py-1 text-xs font-medium";
const clients = (n: number) => `${n} ${n === 1 ? "client" : "clients"}`;

/** The member's coach as they stand now, or an invitation to pick one. */
function Coach({ name, trainer, canAssign }: { name: string | null; trainer?: TrainerOption; canAssign: boolean }) {
  if (!name) return <Hollow icon={UserRoundPlus} title="No trainer yet" hint={canAssign ? "Choose a branch trainer below to coach this member's workouts and progress." : "Nobody is coaching this member at the moment."} />;
  return (
    <div className="gym-fade-in relative flex flex-wrap items-center gap-5 overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[linear-gradient(120deg,color-mix(in_oklab,var(--tile)_30%,var(--card)),var(--card)_75%)] p-5 sm:p-6">
      <Dumbbell aria-hidden className="pointer-events-none absolute -bottom-10 right-24 size-40 -rotate-12 text-[var(--tile)] opacity-[0.1]" />
      <span className="relative shrink-0">
        <span className="block rounded-full bg-[linear-gradient(135deg,var(--primary),var(--tile))] p-1 shadow-[0_16px_28px_-14px_var(--tile)]">
          <span className="block rounded-full bg-card ring-4 ring-card">
            <PersonAvatar name={name} photo={trainer?.photo_url} className="size-20 ring-0 ring-offset-0 **:data-[slot=avatar-fallback]:font-display **:data-[slot=avatar-fallback]:text-2xl **:data-[slot=avatar-fallback]:text-foreground" />
          </span>
        </span>
        <span className="gym-dot absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full ring-4 ring-card">
          <Dumbbell className="size-4" />
        </span>
      </span>
      <div className="relative min-w-0 flex-1 basis-48">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--tile)]">Coached by</p>
        <p className="break-words font-display text-3xl font-semibold uppercase leading-tight">{name}</p>
        {trainer?.specialty && (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Award className="size-4 text-[var(--tile)]" /> {trainer.specialty}
            {trainer.years_experience != null && ` · ${trainer.years_experience} ${trainer.years_experience === 1 ? "year" : "years"}`}
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap gap-2">
          {trainer && (
            <span className={PILL}>
              <Users className="size-3.5 text-[var(--tile)]" /> {clients(trainer.clients)}
            </span>
          )}
          {trainer?.phone && (
            <span className={cn(PILL, "tabular-nums")}>
              <Phone className="size-3.5 text-[var(--tile)]" /> {trainer.phone}
            </span>
          )}
        </div>
      </div>
      {trainer?.phone && (
        <Button asChild className="gym-press relative h-11 rounded-xl px-5 font-semibold">
          <a href={`tel:${trainer.phone}`}>
            <Phone /> Call
          </a>
        </Button>
      )}
    </div>
  );
}

/** A member's assigned trainer; the manager and receptionist can change it. */
export function TrainerCard({ member, canAssign, onChanged }: { member: Member; canAssign: boolean; onChanged: () => void }) {
  const t = useFetch<TrainerOption[] | Page<TrainerOption>>(canAssign ? "/trainers/" : null);
  const trainers = Array.isArray(t.data) ? t.data : (t.data?.results ?? []);
  const saved = member.assigned_trainer ? String(member.assigned_trainer) : "";
  const [value, setValue] = React.useState(saved);
  const [seen, setSeen] = React.useState(saved);
  const [busy, setBusy] = React.useState<"save" | "remove" | null>(null);
  // The selector follows the member's trainer whenever that changes.
  if (saved !== seen) {
    setSeen(saved);
    setValue(saved);
  }

  const current = trainers.find((x) => String(x.id) === saved);
  const currentName = saved ? (member.assigned_trainer_name ?? current?.name ?? "Assigned trainer") : null;
  const picked = trainers.find((x) => String(x.id) === value);
  const changed = value !== saved;

  const options = trainers.map((x) => ({ value: String(x.id), label: x.name, hint: [clients(x.clients), x.phone].filter(Boolean).join(" · ") }));
  // The trainer already assigned stays readable even if they are no longer offered.
  if (saved && !current) options.unshift({ value: saved, label: currentName!, hint: "Current trainer" });

  async function assign(next: string, kind: "save" | "remove") {
    setBusy(kind);
    try {
      await api(`/members/${member.id}/assign-trainer/`, { method: "POST", body: { trainer: next ? Number(next) : null } });
      toast.success(next ? "Trainer assigned." : "Trainer removed.");
      // The list carries each trainer's client count, which has just moved.
      t.reload();
      onChanged();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel title="Trainer" subtitle="Who coaches this member" icon={Dumbbell} color={WARM} aside={canAssign && t.data ? <Count value={trainers.length} label={trainers.length === 1 ? "trainer here" : "trainers here"} /> : undefined}>
      <div className="grid gap-4">
        <Coach name={currentName} trainer={current} canAssign={canAssign} />

        {canAssign && (
          <div className="grid gap-3 rounded-3xl border border-dashed border-[color-mix(in_oklab,var(--tile)_40%,transparent)] bg-background/40 p-4">
            <label htmlFor="assign-trainer" className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
              <Repeat className="size-4 text-[var(--tile)]" /> {saved ? "Change trainer" : "Assign a trainer"}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1 basis-52">
                <Combobox id="assign-trainer" label="Trainer" className="h-11" value={value} onChange={setValue} options={options} placeholder="Choose a trainer" searchPlaceholder="Search name or phone…" empty="No trainer matches." />
              </div>
              <Button className="gym-press h-11 rounded-xl px-5 font-semibold max-sm:flex-1" disabled={Boolean(busy) || !changed || !value} onClick={() => assign(value, "save")}>
                {busy === "save" ? <Spin /> : <Check />} {busy === "save" ? "Saving…" : saved ? "Save change" : "Assign"}
              </Button>
              {saved && (
                <Button variant="outline" className="gym-press h-11 rounded-xl border-alert/40 text-alert hover:bg-alert/10 hover:text-alert max-sm:flex-1" disabled={Boolean(busy)} onClick={() => assign("", "remove")}>
                  {busy === "remove" ? <Spin /> : <UserRoundX />} {busy === "remove" ? "Removing…" : "Remove"}
                </Button>
              )}
            </div>

            {t.error ? (
              <p role="alert" className="text-xs text-destructive">
                {t.error}
              </p>
            ) : changed && picked ? (
              <div style={tint("var(--success)")} className="gym-row gym-fade-in flex items-center gap-3 rounded-2xl p-2.5">
                <ArrowRight aria-hidden className="size-4 shrink-0 text-[var(--tile)]" />
                <PersonAvatar name={picked.name} photo={picked.photo_url} className="size-9" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{picked.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">Will have {clients(picked.clients + (member.status === "active" ? 1 : 0))}</span>
                </span>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{t.data && !trainers.length ? "No trainers yet. The manager adds them under Settings." : "The trainer writes this member's workout plans and records their progress."}</p>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
