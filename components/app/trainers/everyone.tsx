"use client";

import * as React from "react";
import Link from "next/link";
import { Award, Dumbbell, Eye, Fingerprint, Handshake, Pencil, Phone, Play, Search, Snowflake, Trash2, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { tint } from "@/components/app/chart-bits";
import { Filter, FILTER_BAR } from "@/components/app/door/shared";
import { Combobox } from "@/components/app/pickers";
import { Empty, ErrorBox, Loading } from "@/components/app/ui-bits";
import { PersonAvatar, SearchBox, Section, type View } from "@/components/app/section-kit";
import { TrainerEnding, type Ending } from "@/components/app/trainers/freelance-actions";
import { EditTrainer } from "@/components/app/trainers/freelance";
import { useAll, type FetchState } from "@/hooks/use-fetch";
import { api, errMsg } from "@/lib/api";
import { money, titleCase } from "@/lib/format";
import type { Freelancer, TrainerOption } from "@/lib/types";
import { cn } from "@/lib/utils";

const GREEN = "var(--primary)";
const MENU = "var(--page, var(--orange))";

const KINDS = [
  { value: "", label: "All trainers", hint: "Employees and freelancers" },
  { value: "employee", label: "Employees", hint: "On the branch staff" },
  { value: "freelance", label: "Freelancers", hint: "Renting space" },
];

type Person = {
  key: string;
  kind: "employee" | "freelance";
  name: string;
  phone: string;
  clients: number;
  employee?: TrainerOption;
  freelancer?: Freelancer;
};

/** Every trainer working at the branch, the employees and the freelancers together. */
export function EveryTrainer({
  view,
  action,
  trainers,
  canEdit,
  canDelete,
  onChanged,
}: {
  view: View;
  /** The "Register freelancer" button, shown at the top of the list. */
  action?: React.ReactNode;
  trainers: FetchState<TrainerOption[]>;
  canEdit: boolean;
  canDelete: boolean;
  onChanged: () => void;
}) {
  const freelancers = useAll<Freelancer>("/freelancers/", { link_status: "active" });
  const [kind, setKind] = React.useState("");
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<Freelancer | null>(null);
  const [ask, setAsk] = React.useState<{ trainer: Freelancer; kind: Ending } | null>(null);
  const [waking, setWaking] = React.useState<number | null>(null);

  function changed() {
    freelancers.reload();
    onChanged();
  }

  async function reactivate(f: Freelancer) {
    setWaking(f.id);
    try {
      await api(`/freelancers/${f.id}/`, { method: "PATCH", body: { status: "active" } });
      toast.success("Trainer reactivated.");
      changed();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setWaking(null);
    }
  }

  const waiting = !freelancers.data || (trainers.loading && !trainers.data);
  const everyone: Person[] = [
    ...(trainers.data ?? []).map((t): Person => ({ key: `e${t.id}`, kind: "employee", name: t.name, phone: t.phone, clients: t.clients, employee: t })),
    ...(freelancers.data ?? []).map((f): Person => ({ key: `f${f.id}`, kind: "freelance", name: f.full_name, phone: f.phone, clients: f.client_count, freelancer: f })),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const term = q.trim().toLowerCase();
  const shown = everyone.filter((p) => (!kind || p.kind === (kind as Person["kind"])) && (!term || p.name.toLowerCase().includes(term) || p.phone.toLowerCase().includes(term)));
  const staff = everyone.filter((p) => p.kind === "employee").length;

  return (
    <Section
      view={view}
      subtitle={waiting ? "Fetching trainers…" : `${shown.length} ${shown.length === 1 ? "trainer" : "trainers"} · ${staff} employees, ${everyone.length - staff} freelancers`}
      tools={action}
    >
      <div className={cn(FILTER_BAR, "sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]")}>
        <Filter icon={Search} label="Search" className="[&>div]:w-full sm:[&>div]:w-full">
          <SearchBox label="Search trainers" placeholder="Name or phone" value={q} onChange={setQ} />
        </Filter>
        <Filter icon={Users} label="Type">
          <Combobox label="Trainer type" className="h-10 w-full" value={kind} onChange={setKind} options={KINDS} searchPlaceholder="Search types…" />
        </Filter>
      </div>
      {freelancers.error ? (
        <ErrorBox message={freelancers.error} onRetry={freelancers.reload} />
      ) : waiting ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Empty title={everyone.length ? "No trainer matches" : "No trainers yet"} hint={everyone.length ? "Try another type or a different name." : "Employee trainers come from staff accounts; freelancers register or claim the gym."} />
      ) : (
        <ul className="gym-fade-in grid gap-4 md:grid-cols-2">
          {shown.map((p) => {
            const employee = p.kind === "employee";
            const frozen = p.freelancer?.status === "inactive";
            const color = employee ? GREEN : frozen ? "#7dd3fc" : MENU;
            const fee = p.freelancer?.instruction;
            const chip = "flex min-w-0 items-center gap-1.5 rounded-full border bg-background/50 px-2.5 py-1 text-xs";
            return (
              <li
                key={p.key}
                style={{ ...tint(color), "--other": employee ? MENU : GREEN } as React.CSSProperties}
                className="gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]"
              >
                <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
                <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_28%,var(--card)))] p-4">
                  {employee ? (
                    <Dumbbell aria-hidden className="pointer-events-none absolute -bottom-7 right-10 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
                  ) : (
                    <Handshake aria-hidden className="pointer-events-none absolute -bottom-7 right-10 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
                  )}
                  <PersonAvatar name={p.name} className="relative size-16 text-lg" />
                  <div className="relative min-w-0 flex-1">
                    <p className="line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide">{p.name}</p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Phone className="size-3 shrink-0" /> <span className="truncate">{p.phone || "No phone"}</span>
                    </p>
                    <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--tile)_50%,transparent)] bg-background/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--tile)]">
                      {frozen ? <Snowflake className="size-3" /> : employee ? <Dumbbell className="size-3" /> : <Handshake className="size-3" />}
                      {frozen ? "Frozen" : employee ? "Employee" : "Freelance"}
                    </span>
                  </div>
                  {p.freelancer && canDelete && (
                    <Button variant="ghost" size="icon-sm" className="gym-press relative -mr-1 shrink-0 self-start rounded-lg text-muted-foreground hover:bg-alert/15 hover:text-alert" aria-label={`Delete ${p.name}`} onClick={() => setAsk({ trainer: p.freelancer!, kind: "delete" })}>
                      <Trash2 />
                    </Button>
                  )}
                </div>

                <div className="flex flex-1 flex-col gap-3.5 p-4">
                  <div className="flex flex-wrap gap-2">
                    {p.freelancer ? (
                      <>
                        <span className={chip} title="Machine ID on the door device">
                          <Fingerprint className="size-3.5 shrink-0 text-[var(--tile)]" /> {p.freelancer.machine_id ? `Door ID #${p.freelancer.machine_id}` : "No door ID"}
                        </span>
                        <span className={chip}>
                          <Wallet className="size-3.5 shrink-0 text-[var(--other)]" /> {fee ? `${money(fee.amount)} · ${titleCase(fee.billing_cycle)}` : "No fee set"}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className={chip}>
                          <Award className="size-3.5 shrink-0 text-[var(--tile)]" /> <span className="truncate">{p.employee?.specialty || "Branch staff"}</span>
                        </span>
                        {p.employee?.years_experience != null && (
                          <span className={chip}>
                            {p.employee.years_experience} {p.employee.years_experience === 1 ? "year" : "years"}
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <p className="flex items-baseline gap-2 rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_14%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-3.5 py-3">
                    <span className="font-display text-3xl font-semibold leading-none tabular-nums text-[var(--tile)]">{p.clients}</span>
                    <span className="text-xs text-muted-foreground">
                      {employee ? "active" : "synced"} {p.clients === 1 ? "client" : "clients"}
                    </span>
                  </p>

                  <div className="mt-auto flex gap-2">
                    <Button asChild size="sm" className="gym-press h-10 flex-1 rounded-xl font-semibold">
                      <Link href={p.employee ? `/trainers/${p.employee.id}` : `/trainers/freelance/${p.freelancer!.id}`} aria-label={`View ${p.name}`}>
                        <Eye /> View
                      </Link>
                    </Button>
                    {p.freelancer && canEdit && (
                      <>
                        <Button variant="outline" size="sm" className="gym-press h-10 flex-1 rounded-xl" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p.freelancer!)}>
                          <Pencil /> Edit
                        </Button>
                        {frozen ? (
                          <Button variant="outline" size="sm" className="gym-press h-10 flex-1 rounded-xl text-success hover:text-success" aria-label={`Reactivate ${p.name}`} disabled={waking === p.freelancer.id} onClick={() => reactivate(p.freelancer!)}>
                            <Play /> Reactivate
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" className="gym-press h-10 flex-1 rounded-xl text-info hover:text-info" aria-label={`Freeze ${p.name}`} onClick={() => setAsk({ trainer: p.freelancer!, kind: "freeze" })}>
                            <Snowflake /> Freeze
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <EditTrainer key={editing.id} trainer={editing} onClose={() => setEditing(null)} onSaved={changed} />}
      </Dialog>
      <TrainerEnding ask={ask} onClose={() => setAsk(null)} onDone={changed} />
    </Section>
  );
}
