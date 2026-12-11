"use client";

import * as React from "react";
import { DoorClosed, DoorOpen, Search, UsersRound } from "lucide-react";
import { tint } from "@/components/app/chart-bits";
import { Filter, FILTER_BAR, GREEN, MENU, personLook, reasonLabel } from "@/components/app/door/shared";
import { Combobox } from "@/components/app/pickers";
import { PersonAvatar, SearchBox, Section, type View } from "@/components/app/section-kit";
import { Empty, ErrorBox, Loading, Pager } from "@/components/app/ui-bits";
import { useList } from "@/hooks/use-fetch";
import { date } from "@/lib/format";
import type { DoorIdentity } from "@/lib/types";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "", label: "All people" },
  { value: "member", label: "Members" },
  { value: "freelance_trainer", label: "Freelance trainers" },
  { value: "freelance_client", label: "Trainers' clients" },
  { value: "employee_trainer", label: "Employee trainers" },
  { value: "receptionist", label: "Receptionists" },
  { value: "manager", label: "Managers" },
];

/** Everyone with a machine ID, and whether the door opens for them. */
export function Identities({ view }: { view: View }) {
  const [type, setType] = React.useState("");
  const [q, setQ] = React.useState("");
  const [term, setTerm] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const allowed = view.key === "allowed" ? "1" : view.key === "denied" ? "0" : "";
  const list = useList<DoorIdentity>("/door/identities/", { person_type: type, allowed, q: term });
  const narrowed = Boolean(type || term || allowed);

  return (
    <Section
      view={view}
      subtitle={list.loading && !list.data ? "Fetching people…" : `${list.count} ${list.count === 1 ? "person" : "people"}${term ? ` matching “${term}”` : ""}`}
    >
      <div className={cn(FILTER_BAR, "sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]")}>
        <Filter icon={Search} label="Search" className="[&>div]:w-full sm:[&>div]:w-full">
          <SearchBox label="Search people at the door" placeholder="Name" value={q} onChange={setQ} />
        </Filter>
        <Filter icon={UsersRound} label="Who">
          <Combobox label="Person type" className="h-10 w-full" value={type} onChange={setType} options={TYPES} searchPlaceholder="Search types…" />
        </Filter>
      </div>
      {list.error ? (
        <ErrorBox message={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Loading />
      ) : list.rows.length === 0 ? (
        <Empty title={narrowed ? "Nobody matches" : "No machine IDs yet"} hint={narrowed ? "Pick another card, type or search." : "Registered members and freelancers appear here with their machine ID."} />
      ) : (
        <>
          <ul className={cn("gym-fade-in grid gap-4 md:grid-cols-2", list.loading && "opacity-60")}>
            {list.rows.map((i) => (
              <IdentityCard key={i.id} person={i} />
            ))}
          </ul>
          <Pager page={list.page} pages={list.pages} setPage={list.setPage} count={list.count} />
        </>
      )}
    </Section>
  );
}

function IdentityCard({ person: p }: { person: DoorIdentity }) {
  const look = personLook(p.person_type);
  const Door = p.allowed ? DoorOpen : DoorClosed;
  const note = p.allowed ? (p.allowed_until ? `Until ${date(p.allowed_until)}` : "No end date") : reasonLabel(p.reason) || "Not allowed";
  return (
    <li
      style={{ ...tint(p.allowed ? GREEN : "var(--alert)"), "--other": MENU } as React.CSSProperties}
      className="gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]"
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
      <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_30%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_30%,var(--card)))] p-4">
        <Door aria-hidden className="pointer-events-none absolute -bottom-7 right-24 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
        <PersonAvatar name={p.display_name || "?"} className="relative size-14" />
        <div className="relative min-w-0 flex-1">
          <h3 className="line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide">{p.display_name || "No name"}</h3>
          <span className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--other)_50%,transparent)] bg-background/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em]">
            <look.icon className="size-3 shrink-0 text-[var(--other)]" /> <span className="truncate">{look.label}</span>
          </span>
        </div>
        <p className="relative grid min-w-16 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,color-mix(in_oklab,var(--other)_80%,#000),color-mix(in_oklab,var(--other)_45%,#000))] px-3 py-2 text-white shadow-[0_14px_26px_-12px_var(--other)]">
          <span className="text-[10px] font-bold uppercase leading-none tracking-[0.12em] opacity-85">ID</span>
          <span className="mt-1 font-display text-2xl font-semibold leading-none tabular-nums">{p.machine_id}</span>
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[linear-gradient(90deg,color-mix(in_oklab,var(--tile)_16%,transparent),transparent)] px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.06em] text-[var(--tile)]">
          <span className="grid size-8 place-items-center rounded-xl bg-[var(--tile)] text-black">
            <Door className="size-4.5" />
          </span>
          {p.allowed ? "Door opens" : "Door stays shut"}
        </span>
        <span className="rounded-full border bg-background/50 px-2.5 py-1 text-xs text-muted-foreground">{note}</span>
      </div>
    </li>
  );
}
