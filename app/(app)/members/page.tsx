"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarDays, Fingerprint, Layers, Pencil, Phone, Search, Snowflake, Trash2, UserCheck, UserMinus, UserPlus, Users, X, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { Filter, FILTER_BAR } from "@/components/app/door/shared";
import { MemberEnding, type Ending } from "@/components/app/members/member-actions";
import { MemberDialog } from "@/components/app/members/member-dialog";
import { Divider, Empty, ErrorBox, Loading, NoAccess, Pager } from "@/components/app/ui-bits";
import { LoadingText } from "@/components/app/loaders";
import { useAuth } from "@/lib/auth";
import { useFetch, useList } from "@/hooks/use-fetch";
import type { Page } from "@/lib/api";
import { date, initials } from "@/lib/format";
import type { Member } from "@/lib/types";
import { cn } from "@/lib/utils";

// Green and the colour of the Members menu button; the third state is the two mixed.
const GREEN = "var(--primary)";
const MENU = "var(--page, var(--people))";
const BLEND = "color-mix(in oklab, var(--page, var(--people)) 55%, var(--primary))";

const FILTERS: { key: string; label: string; hint: string; icon: LucideIcon; color: string }[] = [
  { key: "", label: "All members", hint: "Whole branch", icon: Users, color: GREEN },
  { key: "active", label: "Active members", hint: "Can train today", icon: UserCheck, color: GREEN },
  { key: "frozen", label: "Frozen members", hint: "Paused for now", icon: Snowflake, color: MENU },
  { key: "inactive", label: "Inactive members", hint: "Deactivated, no longer training", icon: UserMinus, color: BLEND },
];

/** The three states a member can be in, as large figures that also filter the list. */
function StatusCards({ allowed, status, onPick }: { allowed: boolean; status: string; onPick: (status: string) => void }) {
  const all = useFetch<Page<Member>>(allowed ? "/members/" : null, { status: "", page: 1 });
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {FILTERS.slice(1).map((f) => (
        <StatusCard key={f.key} filter={f} allowed={allowed} all={all.data?.count} on={status === f.key} onPick={() => onPick(status === f.key ? "" : f.key)} />
      ))}
    </div>
  );
}

function StatusCard({ filter, allowed, all, on, onPick }: { filter: (typeof FILTERS)[number]; allowed: boolean; all?: number; on: boolean; onPick: () => void }) {
  const total = useFetch<Page<Member>>(allowed ? "/members/" : null, { status: filter.key, page: 1 });
  const count = total.data?.count;
  const share = count !== undefined && all ? Math.round((count / all) * 100) : 0;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      style={tint(filter.color)}
      className={cn(
        "gym-lift gym-press relative cursor-pointer overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_28%,var(--card)),var(--card)_72%)] p-5 text-left shadow-[0_22px_44px_-30px_var(--tile)] outline-none transition-colors hover:border-[var(--tile)] focus-visible:ring-2 focus-visible:ring-ring",
        on && "border-[var(--tile)] ring-2 ring-[var(--tile)]",
      )}
    >
      <filter.icon aria-hidden className="pointer-events-none absolute -right-5 -top-5 size-32 text-[var(--tile)] opacity-10" />
      <span className="flex items-center gap-3">
        <span className="gym-dot grid size-12 shrink-0 place-items-center rounded-2xl">
          <filter.icon className="size-6" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold uppercase tracking-[0.1em]">{filter.label}</span>
          <span className="block truncate text-xs text-muted-foreground">{filter.hint}</span>
        </span>
      </span>
      <span className="mt-4 flex items-end justify-between gap-3">
        <span className="font-display text-5xl font-bold leading-none tabular-nums">{count === undefined ? (total.error ? "—" : "…") : count.toLocaleString("en-US")}</span>
        <span className="rounded-full border border-[color-mix(in_oklab,var(--tile)_40%,transparent)] bg-background/50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--tile)]">{share}% of all</span>
      </span>
      <span aria-hidden className="mt-4 block h-2 overflow-hidden rounded-full bg-background/60">
        <span className="block h-full rounded-full bg-[linear-gradient(90deg,var(--tile),color-mix(in_oklab,var(--tile)_55%,white))] transition-[width] duration-500" style={{ width: `${share}%` }} />
      </span>
    </button>
  );
}

function MemberCard({ m, onEdit, onDelete }: { m: Member; onEdit?: () => void; onDelete?: () => void }) {
  const look = FILTERS.find((f) => f.key === m.status) ?? FILTERS[0];
  const chip = "flex min-w-0 items-center gap-1.5 rounded-full border bg-background/50 px-2.5 py-1 text-xs";
  return (
    <li style={{ ...tint(look.color), "--other": m.status === "frozen" ? GREEN : MENU } as React.CSSProperties} className="gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]">
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
      <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_28%,var(--card)))] p-4">
        <look.icon aria-hidden className="pointer-events-none absolute -bottom-7 right-24 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
        <Avatar className="relative size-14 ring-2 ring-[color-mix(in_oklab,var(--tile)_65%,transparent)] ring-offset-2 ring-offset-card">
          {m.photo_url && <AvatarImage src={m.photo_url} alt="" />}
          <AvatarFallback className="gym-dot font-semibold">{initials(m.full_name)}</AvatarFallback>
        </Avatar>
        <div className="relative min-w-0 flex-1">
          {/* the whole card opens the profile; its buttons sit above */}
          <Link href={`/members/${m.id}`} className="line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide outline-none after:absolute after:-inset-96 focus-visible:underline">
            {m.full_name}
          </Link>
          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Phone className="size-3 shrink-0" /> <span className="truncate">{m.phone}</span>
          </span>
        </div>
        <p title="Machine ID on the door device" className="relative grid min-w-16 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,color-mix(in_oklab,var(--tile)_80%,#000),color-mix(in_oklab,var(--tile)_45%,#000))] px-3 py-2 text-white shadow-[0_14px_26px_-12px_var(--tile)]">
          <Fingerprint className="size-3.5 opacity-85" />
          <span className="mt-1 font-display text-xl font-semibold leading-none tabular-nums">#{m.machine_id}</span>
        </p>
      </div>

      <div className="flex flex-1 items-center justify-between gap-3 p-3.5">
        <div className="flex min-w-0 flex-wrap gap-2">
          <span className={cn(chip, "border-[color-mix(in_oklab,var(--tile)_50%,transparent)] font-bold uppercase tracking-[0.08em] text-[var(--tile)]")}>
            <span aria-hidden className="size-1.5 rounded-full bg-[var(--tile)]" /> {m.status}
          </span>
          <span className={chip}>
            <Layers className="size-3.5 shrink-0 text-[var(--other)]" /> <span className="truncate">{m.plan_name ?? "No plan"}</span>
          </span>
          <span className={chip}>
            <CalendarDays className="size-3.5 shrink-0 text-[var(--tile)]" /> {date(m.joined_on)}
          </span>
        </div>
        <div className="flex shrink-0 gap-1.5">
          {onEdit && (
            <button type="button" aria-label={`Edit ${m.full_name}`} title="Edit" onClick={onEdit} className={cn(ACTION, "text-primary hover:border-primary/60 hover:bg-primary/15")}>
              <Pencil className="size-4" />
            </button>
          )}
          {onDelete && (
            <button type="button" aria-label={`Delete ${m.full_name}`} title="Delete" onClick={onDelete} className={cn(ACTION, "text-alert hover:border-alert/60 hover:bg-alert/15")}>
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

const ACTION = "gym-press relative z-10 grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border bg-background/60 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring";

export default function MembersPage() {
  const { can } = useAuth();
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [status, setStatus] = React.useState("");
  // The dialog is open for a new member (`null`) or for the one being edited.
  const [form, setForm] = React.useState<{ member: Member | null } | null>(null);
  const [ending, setEnding] = React.useState<{ member: Member; kind: Ending } | null>(null);
  // Bumped after a change, so the figures at the top are counted again.
  const [version, setVersion] = React.useState(0);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const allowed = can("members");
  const list = useList<Member>(allowed ? "/members/" : null, { q: debounced, status });
  if (!allowed) return <NoAccess />;
  const chosen = FILTERS.find((f) => f.key === status) ?? FILTERS[0];
  const changed = () => {
    list.reload();
    setVersion((v) => v + 1);
  };

  return (
    <>
      <h1 className="sr-only">Members</h1>
      <StatusCards key={version} allowed={allowed} status={status} onPick={setStatus} />

      <Divider />

      <section className="gym-chart p-4 sm:p-5" style={tint(GREEN)}>
        <header className="mb-4 flex flex-wrap items-center gap-3">
          <span className="gym-tile-icon grid size-9 place-items-center rounded-xl">
            <chosen.icon className="size-4.5" />
          </span>
          <div className="mr-auto">
            <h2 className="text-xl font-semibold uppercase leading-none">{chosen.label}</h2>
            <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
              {list.loading ? <LoadingText>Fetching members…</LoadingText> : `${list.count.toLocaleString("en-US")} ${list.count === 1 ? "member" : "members"}${debounced ? ` matching “${debounced}”` : ""}`}
            </p>
          </div>
          {status && (
            <Button variant="outline" className="gym-press h-10 rounded-xl px-3 font-semibold" onClick={() => setStatus("")}>
              <Users /> Show all
            </Button>
          )}
          {can("members", "create") && (
            <Button className="gym-press h-10 rounded-xl px-4 font-semibold" onClick={() => setForm({ member: null })}>
              <UserPlus /> Register member
            </Button>
          )}
        </header>

        <div className={FILTER_BAR}>
          <Filter icon={Search} label="Search">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Search members" className="h-10 rounded-xl pl-10 pr-10" placeholder="Name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
              {q && (
                <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                  <X className="size-4" />
                </button>
              )}
            </div>
          </Filter>
        </div>

        {list.loading && !list.rows.length ? (
          <Loading />
        ) : list.error ? (
          <ErrorBox message={list.error} onRetry={list.reload} />
        ) : list.rows.length === 0 ? (
          <Empty title="No members found" hint={debounced || status ? "Try a different search or filter." : "Register the first member to get started."} />
        ) : (
          <div>
            <ul className={cn("gym-fade-in grid gap-4 transition-opacity md:grid-cols-2", list.loading && "opacity-60")}>
              {list.rows.map((m) => (
                <MemberCard
                  key={m.id}
                  m={m}
                  onEdit={can("members", "edit") ? () => setForm({ member: m }) : undefined}
                  onDelete={can("members", "delete") ? () => setEnding({ member: m, kind: "delete" }) : undefined}
                />
              ))}
            </ul>
            <Pager page={list.page} pages={list.pages} setPage={list.setPage} count={list.count} />
          </div>
        )}
      </section>

      <MemberDialog open={Boolean(form)} onOpenChange={(o) => !o && setForm(null)} member={form?.member} onSaved={changed} />
      <MemberEnding ask={ending} onClose={() => setEnding(null)} onDone={changed} />
    </>
  );
}
