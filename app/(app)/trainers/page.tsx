"use client";

import * as React from "react";
import { Dumbbell, Handshake, Hourglass, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Divider, NoAccess } from "@/components/app/ui-bits";
import { tint } from "@/components/app/chart-bits";
import { BranchTrainers } from "@/components/app/trainers/branch";
import { EveryTrainer } from "@/components/app/trainers/everyone";
import { FreelanceClients } from "@/components/app/trainers/clients";
import { FreelanceTrainers, PendingClaims, RegisterTrainer } from "@/components/app/trainers/freelance";
import type { View } from "@/components/app/section-kit";
import { useAuth } from "@/lib/auth";
import { useFetch } from "@/hooks/use-fetch";
import type { Page } from "@/lib/api";
import type { TrainerOption } from "@/lib/types";
import { cn } from "@/lib/utils";

// Green for the staff, the page's orange for freelancers.
const ORANGE = "var(--page, var(--orange))";
const VIEWS: View[] = [
  { key: "all", label: "All trainers", hint: "All trainers", icon: Users, color: "var(--primary)" },
  { key: "branch", label: "Employees", hint: "On the branch staff", icon: Dumbbell, color: "var(--primary)" },
  { key: "freelance", label: "Freelancers", hint: "Renting space here", icon: Handshake, color: ORANGE },
  { key: "pending", label: "Synced Freelancers", hint: "Need a fee", icon: Hourglass, color: "var(--pink)" },
  { key: "clients", label: "Freelance clients", hint: "Freelance", icon: Users, color: ORANGE },
];

/** One kind of trainer, large. Pressing it lists them; pressing again lists everyone. */
function KindCard({ view, count, parts, on, onPick }: { view: View; count: number | undefined; parts: [string, number | undefined][]; on: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      style={tint(view.color)}
      className={cn(
        "gym-lift gym-press relative min-w-0 cursor-pointer overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_28%,var(--card)),var(--card)_72%)] p-5 text-left shadow-[0_22px_44px_-30px_var(--tile)] outline-none transition-colors hover:border-[var(--tile)] focus-visible:ring-2 focus-visible:ring-ring sm:p-6",
        on && "border-[var(--tile)] ring-2 ring-[var(--tile)]",
      )}
    >
      <view.icon aria-hidden className="pointer-events-none absolute -right-5 -top-5 size-36 text-[var(--tile)] opacity-10" />
      <span className="flex items-center gap-3">
        <span className="gym-dot grid size-12 shrink-0 place-items-center rounded-2xl">
          <view.icon className="size-6" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold uppercase tracking-[0.12em]">{view.label}</span>
          <span className="block truncate text-xs text-muted-foreground">{view.hint}</span>
        </span>
      </span>
      <span className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <span className="font-display text-5xl font-bold leading-none tabular-nums">{count ?? "…"}</span>
        <span className="flex flex-wrap gap-2">
          {parts.map(([label, value]) => (
            <span key={label} className="rounded-xl border border-[color-mix(in_oklab,var(--tile)_30%,transparent)] bg-background/50 px-3 py-1.5 text-xs">
              <b className="mr-1.5 text-sm tabular-nums text-[var(--tile)]">{value ?? "…"}</b>
              <span className="text-muted-foreground">{label}</span>
            </span>
          ))}
        </span>
      </span>
    </button>
  );
}

const FREELANCE_TABS = [
  { key: "freelance", label: "Trainers", icon: Handshake },
  { key: "clients", label: "Clients", icon: Users },
];

export default function TrainersPage() {
  const { can } = useAuth();
  const allowed = can("freelancers");
  // Branch trainers are staff; listing them needs access to members.
  const seesBranch = can("members");
  const branch = useFetch<TrainerOption[]>(allowed && seesBranch ? "/trainers/" : null);
  const active = useFetch<Page<unknown>>(allowed ? "/freelancers/" : null, { link_status: "active" });
  const pending = useFetch<Page<unknown>>(allowed ? "/freelancers/" : null, { link_status: "pending" });
  const clients = useFetch<Page<unknown>>(allowed ? "/freelance-clients/" : null);
  const [picked, setPicked] = React.useState<View["key"]>("all");
  const [clientsOf, setClientsOf] = React.useState("");
  const [registering, setRegistering] = React.useState(false);
  const [version, setVersion] = React.useState(0);

  if (!allowed) return <NoAccess />;

  const views = VIEWS.filter((v) => v.key !== "branch" || seesBranch);
  const view = views.find((v) => v.key === picked) ?? views[0];
  const freelancing = FREELANCE_TABS.some((t) => t.key === view.key);
  const counts: Record<string, number | undefined> = { all: branch.data && active.data ? branch.data.length + active.data.count : seesBranch ? undefined : active.data?.count, branch: branch.data?.length, freelance: active.data?.count, pending: pending.data?.count, clients: clients.data?.count };

  function show(key: View["key"]) {
    setPicked(key);
    setClientsOf("");
  }

  const register = can("freelancers", "create") && (
    <Button className="gym-press h-11 rounded-xl px-5 font-semibold shadow-[0_14px_28px_-14px_var(--primary)] max-sm:w-full" onClick={() => setRegistering(true)}>
      <UserPlus /> Register freelancer
    </Button>
  );

  function recount() {
    active.reload();
    pending.reload();
    clients.reload();
  }

  return (
    <>
      <h1 className="sr-only">Trainers</h1>
      <div className={cn("grid gap-4", seesBranch && "md:grid-cols-2")}>
        {views
          .filter((v) => v.key === "branch" || v.key === "freelance")
          .map((v) => (
            <KindCard
              key={v.key}
              view={v}
              count={counts[v.key]}
              parts={v.key === "branch" ? [["members coached", branch.data?.reduce((n, t) => n + t.clients, 0)]] : [["clients", clients.data?.count], ["claims waiting", pending.data?.count]]}
              on={view.key === v.key || (v.key === "freelance" && freelancing)}
              onPick={() => show(view.key === v.key ? "all" : v.key)}
            />
          ))}
      </div>

      <Divider />

      {freelancing && (
        <div className="mb-4">
          {/* Freelancers have two lists: the trainers and the people they coach. */}
            <div role="tablist" aria-label="Freelancers" className="gym-fade-in relative grid w-full grid-cols-2 rounded-2xl border border-[color-mix(in_oklab,var(--page,var(--orange))_45%,transparent)] bg-background/60 p-1.5 shadow-[0_18px_36px_-26px_var(--page,var(--orange))] sm:w-[26rem]">
              <span
                aria-hidden
                className={cn(
                  "absolute inset-y-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-xl bg-[linear-gradient(120deg,var(--primary),var(--page,var(--orange)))] transition-transform duration-300 ease-out motion-reduce:transition-none",
                  view.key === "clients" && "translate-x-full",
                )}
              />
              {FREELANCE_TABS.map((t) => {
                const on = view.key === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => show(t.key)}
                    className={cn(
                      "relative flex h-11 cursor-pointer items-center justify-center gap-2.5 rounded-xl text-sm font-bold uppercase tracking-wide outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                      on ? "text-[#08110e]" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <t.icon className="size-4.5" /> {t.label}
                    <span className={cn("rounded-full px-2 py-px text-xs tabular-nums", on ? "bg-black/20" : "bg-muted")}>{counts[t.key] ?? "…"}</span>
                  </button>
                );
              })}
            </div>
        </div>
      )}

      {view.key === "all" && (
        <EveryTrainer
          view={view}
          action={register}
          trainers={branch}
          canEdit={can("freelancers", "edit")}
          canDelete={can("freelancers", "delete")}
          onChanged={recount}
        />
      )}
      {view.key === "branch" && <BranchTrainers view={view} trainers={branch} canManageStaff={can("staff", "create")} />}
      {/* Trainers who synced from their app and still need a fee come first. */}
      {view.key === "freelance" && Boolean(pending.data?.count) && (
        <div className="mb-4">
          <PendingClaims view={VIEWS.find((v) => v.key === "pending")!} canEdit={can("freelancers", "edit")} onChanged={() => { recount(); setVersion((v) => v + 1); }} />
        </div>
      )}
      {view.key === "freelance" && (
        <FreelanceTrainers
          view={{ ...view, color: "var(--primary)" }}
          action={register}
          canEdit={can("freelancers", "edit")}
          canDelete={can("freelancers", "delete")}
          version={version}
          onChanged={recount}
          onShowClients={(id) => {
            setClientsOf(String(id));
            setPicked("clients");
          }}
        />
      )}
      {view.key === "clients" && <FreelanceClients view={view} trainer={clientsOf} setTrainer={setClientsOf} />}

      <RegisterTrainer
        open={registering}
        onClose={() => setRegistering(false)}
        onCreated={() => {
          recount();
          setVersion((v) => v + 1);
          setPicked("freelance");
        }}
      />
    </>
  );
}
