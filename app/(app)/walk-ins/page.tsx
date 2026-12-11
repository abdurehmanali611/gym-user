"use client";

import * as React from "react";
import { Banknote, CircleCheck, Clock, Hash, Hourglass, Landmark, Pencil, Phone, Smartphone, Search, Ticket, Trash2, UserRound, Wallet, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, tint } from "@/components/app/chart-bits";
import { Combobox } from "@/components/app/pickers";
import { PersonAvatar } from "@/components/app/section-kit";
import { CopyButton, Divider, Empty, ErrorBox, Loading, NoAccess } from "@/components/app/ui-bits";
import { DeleteWalkIn, EditWalkIn } from "@/components/app/walkins/walkin-actions";
import { BLANK, useDraft, useUsualAmounts, useWalkInPlans, WalkInFields } from "@/components/app/walkins/walkin-fields";
import { LoadingText, Spin } from "@/components/app/loaders";
import { useAuth } from "@/lib/auth";
import { api, ApiError, apiAll, errMsg } from "@/lib/api";
import { countdown, dateTime, money, titleCase } from "@/lib/format";
import { DESK_METHODS } from "@/lib/pay-methods";
import type { WalkIn } from "@/lib/types";
import { cn } from "@/lib/utils";

const SOON = 60 * 60;

type Filter = { key: string; label: string; hint: string; icon: LucideIcon; color: string };

// Green and the page's blue, and the mix of the two.
const BLUE = "var(--page, var(--info))";
const FILTERS: Filter[] = [
  { key: "telebirr", label: "Telebirr", hint: "Mobile money", icon: Smartphone, color: BLUE },
  { key: "cash", label: "Cash", hint: "Paid at the desk", icon: Banknote, color: "var(--primary)" },
  { key: "cbe", label: "CBE", hint: "Commercial Bank of Ethiopia", icon: Landmark, color: `color-mix(in oklab, ${BLUE} 45%, #a7f3d0)` },
];
const methodColor = (key: string) => FILTERS.find((f) => f.key === key)?.color ?? BLUE;

const ORDERS = [
  { value: "new", label: "Newest first" },
  { value: "ending", label: "Ending soonest" },
];

const total = (rows: WalkIn[]) => money(rows.reduce((sum, w) => sum + Number(w.amount), 0).toFixed(2));
const passes = (n: number) => `${n} ${n === 1 ? "pass" : "passes"}`;

/** Every walk-in still valid, re-read once a minute so ended passes drop off. */
function useValidWalkIns(allowed: boolean) {
  const [data, setData] = React.useState<{ rows: WalkIn[]; fetchedAt: number } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [tick, setTick] = React.useState(0);
  const reload = React.useCallback(() => setTick((t) => t + 1), []);

  React.useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    // The tiles total the whole list, so every page is read.
    apiAll<WalkIn>("/walk-ins/", { valid: 1 })
      .then((rows) => {
        if (cancelled) return;
        setData({ rows, fetchedAt: Date.now() });
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(errMsg(e));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, tick]);

  React.useEffect(() => {
    const t = setInterval(reload, 60000);
    return () => clearInterval(t);
  }, [reload]);

  return { data, error, reload };
}

/** What came in one way for the passes valid now. Also the payment-method filter. */
function MethodCard({ filter, rows, on, onPick }: { filter: Filter; rows: WalkIn[] | null; on: boolean; onPick: () => void }) {
  const mine = rows?.filter((w) => w.method === filter.key);
  const share = mine && rows?.length ? Math.round((mine.length / rows.length) * 100) : 0;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      style={tint(filter.color)}
      className={cn(
        "gym-lift gym-press relative min-w-0 cursor-pointer overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_28%,var(--card)),var(--card)_72%)] p-5 text-left shadow-[0_22px_44px_-30px_var(--tile)] outline-none transition-colors hover:border-[var(--tile)] focus-visible:ring-2 focus-visible:ring-ring",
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
      <span className="mt-4 block truncate font-display text-4xl font-bold leading-none tabular-nums">{mine ? total(mine) : "…"}</span>
      <span className="mt-4 flex items-center justify-between gap-2 text-xs font-semibold">
        <span className="text-muted-foreground">{mine ? passes(mine.length) : " "}</span>
        <span className="tabular-nums text-[var(--tile)]">{share}%</span>
      </span>
      <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-background/60">
        <span className="block h-full rounded-full bg-[var(--tile)] transition-[width] duration-500" style={{ width: `${share}%` }} />
      </span>
    </button>
  );
}

/** Seconds left on a pass, counted down from the moment the list was read. */
function useLeft(w: WalkIn, fetchedAt: number) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return Math.max(0, w.seconds_left - Math.max(0, Math.floor((now - fetchedAt) / 1000)));
}

/** How much of the day is left, as a ring around the person. */
function Ring({ share, name }: { share: number; name: string }) {
  return (
    <span className="relative grid size-16 shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r="29" fill="none" strokeWidth="4" className="stroke-[color-mix(in_oklab,var(--tile)_18%,transparent)]" />
        <circle cx="32" cy="32" r="29" fill="none" strokeWidth="4" strokeLinecap="round" pathLength={100} strokeDasharray={`${share} 100`} className="stroke-[var(--tile)] transition-[stroke-dasharray] duration-1000 ease-linear" />
      </svg>
      {name ? (
        <PersonAvatar name={name} className="size-11" />
      ) : (
        <span className="gym-dot grid size-11 place-items-center rounded-full">
          <UserRound className="size-5" />
        </span>
      )}
    </span>
  );
}

/** One pass, drawn as a ticket: who it is for and how long is left, then the stub with what was paid. */
function PassTicket({ w, fetchedAt, fresh, onEdit, onDelete }: { w: WalkIn; fetchedAt: number; fresh: boolean; onEdit?: () => void; onDelete?: () => void }) {
  const left = useLeft(w, fetchedAt);
  const color = left === 0 ? "var(--alert)" : left < SOON ? "#f8c537" : "var(--success)";
  const method = DESK_METHODS.find((m) => m.key === w.method);
  const MethodIcon = method?.icon ?? Wallet;
  const notch = "absolute -top-2 size-4 rounded-full border border-[color-mix(in_oklab,var(--tile)_40%,var(--border))] bg-card";

  return (
    <li
      style={tint(color)}
      className={cn(
        "gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[color-mix(in_oklab,var(--tile)_40%,var(--border))] bg-[linear-gradient(160deg,color-mix(in_oklab,var(--tile)_16%,var(--card)),var(--card)_62%)]",
        fresh && "ring-2 ring-[var(--tile)]",
      )}
    >
      <div className="flex items-center gap-3 p-3.5">
        <Ring share={Math.min(100, (left / ((w.hours || 24) * 3600)) * 100)} name={w.full_name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" title={w.full_name || undefined}>
            {w.full_name || "Walk-in"}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Phone className="size-3 shrink-0" /> <span className="truncate tabular-nums">{w.phone || "No phone"}</span>
          </p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-2xl font-semibold leading-none tabular-nums text-[var(--tile)]">{left === 0 ? "Ended" : countdown(left)}</span>
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{left === 0 ? "Pass over" : left < SOON ? "Ending soon" : "left"}</span>
          </p>
        </div>
      </div>

      <div aria-hidden className="relative border-t border-dashed border-[color-mix(in_oklab,var(--tile)_45%,var(--border))]">
        <span className={cn(notch, "-left-2")} />
        <span className={cn(notch, "-right-2")} />
      </div>

      <div className="grid flex-1 content-start gap-2 p-3.5 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-display text-xl font-semibold leading-none tabular-nums">{money(w.amount)}</span>
          <span
            style={tint(methodColor(w.method))}
            className="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_oklab,var(--tile)_15%,transparent)] px-2.5 py-1 font-semibold text-[var(--tile)]"
          >
            <MethodIcon className="size-3.5" /> {method?.label ?? titleCase(w.method)}
          </span>
        </div>
        {w.reference && (
          <span className="flex min-w-0 items-center gap-1">
            <Hash className="size-3.5 shrink-0" />
            <span className="min-w-0 truncate font-mono text-foreground">{w.reference}</span>
            <CopyButton value={w.reference} label="Copy reference" />
          </span>
        )}
        {w.plan_name && (
          <span className="flex items-center gap-1.5 font-semibold text-[var(--tile)]">
            <Ticket className="size-3.5 shrink-0" /> <span className="truncate">{w.plan_name} · {w.hours} {w.hours === 1 ? "hour" : "hours"}</span>
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <Clock className="size-3.5 shrink-0" />
          <span className="truncate">
            {dateTime(w.valid_from)}
            {w.approved_by_name ? ` · ${w.approved_by_name}` : ""}
          </span>
        </span>
        {w.note && <span className="break-words">{w.note}</span>}
      </div>

      {left > 0 && (onEdit || onDelete) && (
        <div className="flex justify-end gap-2 border-t border-[color-mix(in_oklab,var(--tile)_20%,var(--border))] px-3 py-2">
          {onEdit && (
            <Button type="button" variant="outline" size="sm" className="gym-press rounded-lg" aria-label={`Edit ${w.full_name || "walk-in"}`} onClick={onEdit}>
              <Pencil /> Edit
            </Button>
          )}
          {onDelete && (
            <Button type="button" variant="outline" size="sm" className="gym-press rounded-lg text-destructive hover:text-destructive" aria-label={`Delete ${w.full_name || "walk-in"}`} onClick={onDelete}>
              <Trash2 /> Delete
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

export default function WalkInsPage() {
  const { can } = useAuth();
  const allowed = can("walkins");
  const canRecord = can("walkins", "create");
  const canEdit = can("walkins", "edit");
  const canDelete = can("walkins", "delete");
  const valid = useValidWalkIns(allowed);
  const usual = useUsualAmounts();
  const [method, setMethod] = React.useState("");
  const [q, setQ] = React.useState("");
  const [order, setOrder] = React.useState("new");
  const [fresh, setFresh] = React.useState<number | null>(null);
  const [admitted, setAdmitted] = React.useState<WalkIn | null>(null);
  const [editing, setEditing] = React.useState<WalkIn | null>(null);
  const [deleting, setDeleting] = React.useState<WalkIn | null>(null);

  if (!allowed) return <NoAccess />;

  const rows = valid.data?.rows ?? null;
  const chosen = FILTERS.find((f) => f.key === method);
  const term = q.trim().toLowerCase();
  const shown = (rows ?? []).filter(
    (w) => (!method || w.method === method) && (!term || [w.full_name, w.phone, w.reference].some((v) => v?.toLowerCase().includes(term))),
  );
  if (order === "ending") shown.sort((a, b) => a.seconds_left - b.seconds_left);
  const soon = rows?.filter((w) => w.seconds_left < SOON).length ?? 0;

  return (
    <>
      <h1 className="sr-only">Walk-ins</h1>
      <div className="grid gap-4 md:grid-cols-3">
        {FILTERS.map((f) => (
          <MethodCard key={f.key} filter={f} rows={rows} on={method === f.key} onPick={() => setMethod(method === f.key ? "" : f.key)} />
        ))}
      </div>

      <Divider />

      {/* Beside the form, the list is laid over its column, so the form alone sets the height of both. */}
      <div className={cn("grid gap-4", canRecord && "lg:grid-cols-[22rem_minmax(0,1fr)]")}>
        {canRecord && (
          <div className="min-w-0">
            <WalkInForm
              usual={usual}
              admitted={admitted}
              onDismiss={() => setAdmitted(null)}
              onSaved={(w) => {
                setAdmitted(w);
                setFresh(w.id);
                valid.reload();
              }}
            />
          </div>
        )}

        <div className={cn("min-w-0", canRecord && "relative")}>
          <section
            className={cn(
              "gym-chart flex flex-col overflow-hidden p-4 sm:p-5",
              canRecord && "max-h-[44rem] lg:!absolute lg:inset-0 lg:max-h-none",
            )}
            style={tint(chosen?.color ?? BLUE)}
          >
            <header className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-[color-mix(in_oklab,var(--tile)_35%,transparent)] bg-[linear-gradient(110deg,color-mix(in_oklab,var(--primary)_22%,transparent),color-mix(in_oklab,var(--tile)_18%,transparent))] p-3">
              <span className="gym-dot relative grid size-12 shrink-0 place-items-center rounded-2xl">
                <Ticket className="size-6" />
                {/* the list is live: passes count down and drop off */}
                <span aria-hidden className="absolute -right-1 -top-1 flex size-3">
                  <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-75 motion-reduce:hidden" />
                  <span className="relative size-3 rounded-full bg-success" />
                </span>
              </span>
              <div className="mr-auto min-w-0">
                <h2 className="text-2xl font-semibold uppercase leading-none">{chosen ? `${chosen.label} passes` : "Valid now"}</h2>
                <p className="mt-1.5 text-xs text-muted-foreground" aria-live="polite">
                  {!rows ? <LoadingText>Fetching passes…</LoadingText> : `${passes(shown.length)}${term ? ` matching “${q.trim()}”` : ""}`}
                </p>
              </div>
              {rows && (
                <p className="rounded-xl border bg-background/60 px-3 py-1.5 text-right">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Total</span>
                  <span className="font-display text-xl font-semibold leading-none tabular-nums">{total(shown)}</span>
                </p>
              )}
              {soon > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMethod("");
                    setQ("");
                    setOrder("ending");
                  }}
                  style={tint("#f8c537")}
                  className="gym-tile gym-press inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <Hourglass className="size-4 text-[var(--tile)]" /> {passes(soon)} ending within the hour
                </button>
              )}
              {method && (
                <Button type="button" variant="outline" size="sm" className="gym-press h-9 rounded-xl" onClick={() => setMethod("")}>
                  Show all
                </Button>
              )}
            </header>
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="mb-3 flex flex-wrap gap-2">
                <div className="relative min-w-0 flex-1 basis-52">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input aria-label="Search walk-ins" className="h-10 rounded-xl pl-10 pr-10" placeholder="Name, phone or reference" value={q} onChange={(e) => setQ(e.target.value)} />
                  {q && (
                    <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                      <X className="size-4" />
                    </button>
                  )}
                </div>
                <Combobox label="Order" value={order} onChange={setOrder} options={ORDERS} className="h-10 w-full sm:w-44" />
              </div>

              {/* The padding keeps a ticket's outline and lift from being clipped. */}
              <div role="region" aria-label="Walk-in passes" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto rounded-2xl p-0.5 outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring">
                {valid.error ? (
                  <ErrorBox message={valid.error} onRetry={valid.reload} />
                ) : !rows ? (
                  <Loading />
                ) : shown.length === 0 ? (
                  <Empty
                    title={rows.length ? "No pass matches" : "No valid walk-ins"}
                    hint={rows.length ? "Try a different search or payment method." : "Walk-ins recorded at the desk appear here with a countdown."}
                  />
                ) : (
                  <ul className="gym-fade-in grid grid-cols-[repeat(auto-fill,minmax(min(15.5rem,100%),1fr))] gap-3">
                    {shown.map((w) => (
                      <PassTicket
                        key={w.id}
                        w={w}
                        fetchedAt={valid.data!.fetchedAt}
                        fresh={w.id === fresh}
                        onEdit={canEdit ? () => setEditing(w) : undefined}
                        onDelete={canDelete ? () => setDeleting(w) : undefined}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      <EditWalkIn
        walk={editing}
        amounts={usual.amounts}
        onClose={() => setEditing(null)}
        onSaved={(w) => {
          setAdmitted((a) => (a?.id === w.id ? w : a));
          usual.reload();
          valid.reload();
        }}
      />
      <DeleteWalkIn
        walk={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(w) => {
          setAdmitted((a) => (a?.id === w.id ? null : a));
          usual.reload();
          valid.reload();
        }}
      />
    </>
  );
}

/** What was just recorded: the desk reads this and lets the person in. */
function Admitted({ w, onClose }: { w: WalkIn; onClose: () => void }) {
  return (
    <div role="status" style={tint("var(--success)")} className="gym-tile gym-fade-in flex items-start gap-3 rounded-2xl p-3.5">
      <span className="gym-tile-icon relative grid size-11 shrink-0 place-items-center rounded-full">
        <CircleCheck className="size-5.5" />
      </span>
      <div className="relative min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--tile)]">Let them in</p>
        <p className="break-words font-display text-xl font-semibold uppercase leading-tight">{w.full_name || "Walk-in"}</p>
        <p className="text-xs text-muted-foreground">
          {money(w.amount)} · {DESK_METHODS.find((m) => m.key === w.method)?.label ?? titleCase(w.method)}
        </p>
        <p className="text-xs text-muted-foreground">Valid until {dateTime(w.valid_until)}</p>
      </div>
      <button type="button" aria-label="Dismiss" onClick={onClose} className="relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
        <X className="size-4" />
      </button>
    </div>
  );
}

function WalkInForm({
  usual,
  admitted,
  onDismiss,
  onSaved,
}: {
  usual: ReturnType<typeof useUsualAmounts>;
  admitted: WalkIn | null;
  onDismiss: () => void;
  onSaved: (w: WalkIn) => void;
}) {
  const draft = useDraft(BLANK);
  const { form, errors } = draft;
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const amount = Number(form.amount);
  const walkInPlans = useWalkInPlans();
  const chosen = walkInPlans.plans?.find((p) => String(p.id) === form.plan);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!draft.check()) return;
    if (!form.plan) {
      draft.refuse(new ApiError(400, "Choose the pass first.", undefined, { plan: "Choose the pass first." }));
      return;
    }
    setBusy(true);
    try {
      const saved = await api<WalkIn>("/walk-ins/", {
        method: "POST",
        body: {
          full_name: form.full_name.trim() || undefined,
          phone: form.phone || undefined,
          plan: Number(form.plan),
          method: form.method,
          reference: form.method === "cash" ? undefined : form.reference.trim(),
        },
      });
      toast.success(`Walk-in recorded. Valid for ${chosen?.walkin_hours ?? 24} hours.`);
      draft.setForm(BLANK);
      usual.reload();
      onSaved(saved);
    } catch (err) {
      draft.refuse(err);
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Record walk-in" icon={Ticket} color="var(--primary)" note={chosen ? `Pass lasts ${chosen.walkin_hours} hours` : "Choose a pass"} className="h-full">
      <form onSubmit={submit} className="grid content-start gap-4">
        {admitted && <Admitted w={admitted} onClose={onDismiss} />}
        <WalkInFields ids="w" draft={draft} amounts={usual.amounts} walkInPlans={walkInPlans} />
        {error && !Object.values(errors).some(Boolean) && (
          <p role="alert" className="rounded-xl border border-alert/40 bg-alert/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="gym-press h-12 rounded-xl text-base font-semibold" disabled={busy || !form.plan}>
          {busy ? <Spin /> : <CircleCheck />} {busy ? "Recording…" : amount > 0 ? `Admit · ${money(form.amount)}` : "Record and admit"}
        </Button>
      </form>
    </Card>
  );
}
