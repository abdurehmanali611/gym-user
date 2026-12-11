"use client";

import * as React from "react";
import { CircleCheck, Clock, Eye, Pencil, Plus, Search, Ticket, Trash2, Users, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { tint } from "@/components/app/chart-bits";
import { ClassTile } from "@/components/app/classes/tiles";
import { ALL_CYCLES_ICON, CYCLE_LOOK, hoursLabel, PlanForm } from "@/components/app/plans/plan-form";
import { DialogBody, SearchBox, Section, type View } from "@/components/app/section-kit";
import { Divider, Empty, ErrorBox, Loading, NoAccess } from "@/components/app/ui-bits";
import { Spin } from "@/components/app/loaders";
import { useAuth } from "@/lib/auth";
import { useAll } from "@/hooks/use-fetch";
import { api, errMsg } from "@/lib/api";
import { money, titleCase } from "@/lib/format";
import { CYCLES, WALKIN_HOURS, type Plan } from "@/lib/types";
import { cn } from "@/lib/utils";

// Memberships are green; walk-in passes take the colour of the Plans menu button.
const GREEN = "var(--primary)";
const MENU = "var(--page, var(--lime))";

type Kind = "members" | "walkins";

const KINDS: (View & { key: Kind })[] = [
  { key: "members", label: "Members", hint: "Membership plans", icon: Users, color: GREEN },
  { key: "walkins", label: "Walk-ins", hint: "Passes paid once", icon: Ticket, color: MENU },
];

/** The smaller cards inside each of the two, keyed by billing cycle or by hours. */
const PARTS: Record<Kind, View[]> = {
  members: (["weekly", "monthly", "quarterly", "yearly"] as const).map((c) => ({ key: c, label: titleCase(c), hint: "", icon: CYCLE_LOOK[c].icon, color: GREEN })),
  walkins: WALKIN_HOURS.map((h) => ({ key: String(h), label: hoursLabel(h), hint: "", icon: Clock, color: MENU })),
};

const SHOW = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "inactive", label: "Inactive" },
];

const kindOf = (p: Plan): Kind => (p.walkin_hours ? "walkins" : "members");
const partOf = (p: Plan) => (p.walkin_hours ? String(p.walkin_hours) : p.cycle);

export default function PlansPage() {
  const { can } = useAuth();
  return can("plans") ? <Plans /> : <NoAccess />;
}

function Plans() {
  const { can } = useAuth();
  const create = can("plans", "create");
  const edit = can("plans", "edit");
  const destroy = can("plans", "delete");
  const list = useAll<Plan>("/plans/", { kind: "all" });
  const [kind, setKind] = React.useState<Kind>("members");
  const [part, setPart] = React.useState("");
  const [show, setShow] = React.useState("all");
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<Plan | "new" | null>(null);
  const [removing, setRemoving] = React.useState<Plan | null>(null);
  const [busy, setBusy] = React.useState(false);

  const view = KINDS.find((v) => v.key === kind) ?? KINDS[0];
  const picked = PARTS[kind].find((v) => v.key === part);
  const rows = list.data ?? [];
  const ofKind = (k: Kind) => rows.filter((p) => kindOf(p) === k);
  const inPart = ofKind(kind).filter((p) => !part || partOf(p) === part);
  const isShown = (p: Plan, key: string) => key === "all" || p.is_active === (key === "active");
  const term = q.trim().toLowerCase();
  const shown = inPart
    .filter((p) => isShown(p, show) && (!term || p.name.toLowerCase().includes(term) || p.description.toLowerCase().includes(term)))
    .sort((a, b) => (a.walkin_hours ?? 0) - (b.walkin_hours ?? 0) || CYCLES.indexOf(a.cycle) - CYCLES.indexOf(b.cycle) || Number(a.price) - Number(b.price));
  const narrowed = Boolean(term || part || show !== "all");

  async function remove() {
    if (!removing) return;
    setBusy(true);
    try {
      await api(`/plans/${removing.id}/`, { method: "DELETE" });
      toast.success("Plan deleted.");
      setRemoving(null);
      list.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="sr-only">Plans</h1>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        {KINDS.map((v) => (
          <ClassTile
            key={v.key}
            view={v}
            count={list.data ? ofKind(v.key).length : undefined}
            on={kind === v.key}
            onPick={() => {
              setKind(v.key);
              setPart("");
            }}
            parts={PARTS[v.key].map((p) => ({
              view: p,
              count: list.data ? ofKind(v.key).filter((x) => partOf(x) === p.key).length : undefined,
              on: kind === v.key && part === p.key,
              // A second click on the picked one goes back to all of its kind.
              onPick: () => {
                setPart(kind === v.key && part === p.key ? "" : p.key);
                setKind(v.key);
              },
            }))}
          />
        ))}
      </div>

      <Divider />

      <Section
        view={{ ...view, label: `${picked ? `${picked.label} ` : ""}${kind === "members" ? (picked ? "memberships" : "Member plans") : picked ? "walk-ins" : "Walk-in passes"}` }}
        subtitle={!list.data ? "Fetching plans…" : `${shown.length} ${shown.length === 1 ? "plan" : "plans"}${term ? ` matching “${q.trim()}”` : ""}`}
        tools={
          create ? (
            <Button className="gym-press h-11 rounded-xl px-5 font-semibold shadow-[0_14px_28px_-14px_var(--primary)]" onClick={() => setEditing("new")}>
              <Plus /> New plan
            </Button>
          ) : (
            !edit && (
              <span className="flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                <Eye className="size-3.5" /> View only
              </span>
            )
          )
        }
      >
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-primary/20 bg-[linear-gradient(110deg,color-mix(in_oklab,var(--primary)_10%,transparent),color-mix(in_oklab,var(--page,var(--lime))_10%,transparent))] p-3 sm:flex-row sm:items-end sm:p-4">
          <Filter icon={Search} label="Search" className="flex-1 [&>div]:w-full sm:[&>div]:w-full">
            <SearchBox label="Search plans" placeholder="Name or description" value={q} onChange={setQ} />
          </Filter>
          <Filter icon={CircleCheck} label="Status">
            <div role="group" aria-label="Status" className="grid h-10 grid-cols-3 gap-1 rounded-xl border bg-background/60 p-1">
              {SHOW.map((o) => (
                <button
                  key={o.key}
                  type="button"
                  aria-pressed={show === o.key}
                  onClick={() => setShow(o.key)}
                  className={cn(
                    "gym-press flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    show === o.key ? "bg-primary text-primary-foreground shadow-[0_8px_16px_-10px_var(--primary)]" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                  )}
                >
                  {o.label}
                  {list.data && <span className="tabular-nums opacity-75">{inPart.filter((p) => isShown(p, o.key)).length}</span>}
                </button>
              ))}
            </div>
          </Filter>
        </div>
        {list.error ? (
          <ErrorBox message={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <Loading />
        ) : shown.length === 0 ? (
          <Empty title={narrowed ? "No plan matches" : "No plans yet"} hint={narrowed ? "Pick another card, status or search." : create ? "Create a plan so new members can be assigned one at registration." : "The manager adds plans."} />
        ) : (
          <ul className={cn("gym-fade-in grid gap-4 md:grid-cols-2", list.loading && "opacity-60")}>
            {shown.map((p) => (
              <PlanCard key={p.id} plan={p} onEdit={edit ? () => setEditing(p) : undefined} onDelete={destroy ? () => setRemoving(p) : undefined} />
            ))}
          </ul>
        )}
      </Section>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <PlanForm plan={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={list.reload} />}
      </Dialog>
      <Dialog open={Boolean(removing)} onOpenChange={(o) => !o && setRemoving(null)}>
        <DialogBody icon={Trash2} color="var(--alert)" title="Delete plan" description="This cannot be undone. If members use this plan, make it inactive instead by editing it.">
          <p className="rounded-2xl border border-alert/30 bg-alert/10 px-4 py-3 font-semibold break-words">
            {removing?.name}
            {removing && (
              <span className="block text-xs font-normal text-muted-foreground">
                {removing.walkin_hours ? `Walk-in · ${hoursLabel(removing.walkin_hours)}` : titleCase(removing.cycle)} · {money(removing.price)}
              </span>
            )}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={() => setRemoving(null)}>
              Keep plan
            </Button>
            <Button type="button" variant="destructive" className="gym-press h-11 rounded-xl font-semibold" disabled={busy} onClick={remove}>
              {busy ? <Spin /> : <Trash2 />} {busy ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogBody>
      </Dialog>
    </>
  );
}

/** One control of the filter bar under its name. */
function Filter({ icon: Icon, label, className, children }: { icon: LucideIcon; label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span aria-hidden className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        <Icon className="size-3.5 text-primary" /> {label}
      </span>
      {children}
    </div>
  );
}

function PlanCard({ plan, onEdit, onDelete }: { plan: Plan; onEdit?: () => void; onDelete?: () => void }) {
  const walkin = plan.walkin_hours;
  const look = walkin ? { icon: Ticket, per: "pass", days: 1 } : (CYCLE_LOOK[plan.cycle] ?? { icon: ALL_CYCLES_ICON, per: plan.cycle, days: 1 });
  const color = walkin ? MENU : GREEN;
  const other = walkin ? GREEN : MENU;
  // How long one payment lasts, for the block at the top.
  const [length, unit] = walkin ? [walkin, walkin === 1 ? "hour" : "hours"] : plan.cycle === "quarterly" ? [3, "months"] : [1, look.per];
  return (
    <li
      style={{ ...tint(color), "--other": other } as React.CSSProperties}
      className={cn("gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]", !plan.is_active && "opacity-80")}
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
      <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_26%,var(--card)))] p-4">
        <look.icon aria-hidden className="pointer-events-none absolute -bottom-7 right-10 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
        <div className="relative grid min-w-20 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,var(--tile),color-mix(in_oklab,var(--tile)_55%,#000))] px-3 py-2.5 text-center text-white shadow-[0_14px_26px_-12px_var(--tile)]">
          <span className="font-display text-3xl font-semibold leading-none tabular-nums">{length}</span>
          <span className="mt-1 text-[11px] font-bold uppercase leading-none tracking-[0.08em]">{unit}</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <h3 className="line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide">{plan.name}</h3>
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--tile)_50%,transparent)] bg-background/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--tile)]">
            <span aria-hidden className={cn("size-1.5 rounded-full", plan.is_active ? "bg-[var(--tile)]" : "bg-muted-foreground")} />
            {plan.is_active ? "Active" : "Inactive"}
          </span>
        </div>
        {onDelete && (
          <Button variant="ghost" size="icon-sm" className="gym-press relative -mr-1 shrink-0 self-start rounded-lg text-muted-foreground hover:bg-alert/15 hover:text-alert" aria-label={`Delete ${plan.name}`} onClick={onDelete}>
            <Trash2 />
          </Button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3.5 p-4">
        <div className="rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_12%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-4 py-3">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-3xl font-semibold leading-none tabular-nums text-[var(--tile)]">{money(plan.price)}</span>
            <span className="text-xs text-muted-foreground">per {look.per}</span>
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">{walkin ? `Admits one person for ${hoursLabel(walkin)}` : look.days > 1 ? `About ${money((Number(plan.price) / look.days).toFixed(2))} a day` : "Paid for each day"}</p>
        </div>

        <p className={cn("line-clamp-3 flex-1 break-words text-sm leading-relaxed", !plan.description && "italic text-muted-foreground")}>{plan.description || "No description."}</p>

        {onEdit && (
          <Button variant="outline" size="sm" className="gym-press h-10 w-full rounded-xl" aria-label={`Edit ${plan.name}`} onClick={onEdit}>
            <Pencil /> Edit
          </Button>
        )}
      </div>
    </li>
  );
}
