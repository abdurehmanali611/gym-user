"use client";
/* eslint-disable react-hooks/set-state-in-effect -- dialogs reset their form when opened; auth/viewport sync on mount */

import * as React from "react";
import {
  CalendarClock,
  CalendarDays,
  Check,
  CircleCheck,
  CircleX,
  Clock,
  Dumbbell,
  Hash,
  Hourglass,
  Layers,
  Phone,
  Tag,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { Filter, FILTER_BAR } from "@/components/app/door/shared";
import { MethodPicker } from "@/components/app/method-picker";
import { Combobox } from "@/components/app/pickers";
import { CopyButton, Empty, ErrorBox, FormRow, Loading, Divider, NoAccess, Pager, StatusBadge, Tone } from "@/components/app/ui-bits";
import { LoadingText } from "@/components/app/loaders";
import { useAuth } from "@/lib/auth";
import { useFetch, useList } from "@/hooks/use-fetch";
import { api, ApiError, errMsg, type Page } from "@/lib/api";
import { date, dateTime, initials, money, titleCase } from "@/lib/format";
import { DESK_METHODS } from "@/lib/pay-methods";
import type { PaymentRequest } from "@/lib/types";
import { cn } from "@/lib/utils";

type StatusFilter = { key: string; label: string; hint: string; empty: string; icon: LucideIcon; color: string };

// Green and the colour of the Payments menu button, and the two mixed; red for what was turned down.
const GREEN = "var(--primary)";
const MENU = "var(--page, var(--money))";
const BLEND = "color-mix(in oklab, var(--page, var(--money)) 55%, var(--primary))";

const FILTERS: StatusFilter[] = [
  { key: "submitted", label: "To approve", hint: "Reference received", empty: "Nothing is waiting for approval.", icon: Hourglass, color: MENU },
  { key: "due", label: "Due", hint: "Not paid yet", empty: "Nobody has an open due payment.", icon: Clock, color: BLEND },
  { key: "approved", label: "Approved", hint: "Money confirmed", empty: "No payment has been approved yet.", icon: CircleCheck, color: GREEN },
  { key: "rejected", label: "Rejected", hint: "Needs correction", empty: "No payment has been rejected.", icon: CircleX, color: "var(--alert)" },
  { key: "", label: "All requests", hint: "Every status", empty: "No payment request has been made yet.", icon: Layers, color: GREEN },
];

const SUBJECTS = [
  { value: "", label: "Everyone" },
  { value: "member", label: "Members" },
  { value: "freelancer", label: "Freelancers" },
];

const REASONS = ["Reference not found", "Amount does not match", "Wrong account", "Reference already used"];

const statusLook = (status: string) => FILTERS.find((f) => f.key === status) ?? FILTERS[FILTERS.length - 1];
const methodLabel = (m: string) => DESK_METHODS.find((x) => x.key === m)?.label ?? titleCase(m);

/** A request count, large, that is also the status filter. */
function FilterTile({ filter, subject, version, on, onPick }: { filter: StatusFilter; subject: string; version: number; on: boolean; onPick: () => void }) {
  const total = useFetch<Page<PaymentRequest>>("/payment-requests/", { status: filter.key, subject, page: 1 });
  const [seen, setSeen] = React.useState(version);
  if (seen !== version) {
    setSeen(version);
    total.reload();
  }
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      style={tint(filter.color)}
      className={cn(
        "gym-lift gym-press relative min-w-0 cursor-pointer overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_28%,var(--card)),var(--card)_72%)] p-4 text-left shadow-[0_22px_44px_-30px_var(--tile)] outline-none transition-colors hover:border-[var(--tile)] focus-visible:ring-2 focus-visible:ring-ring sm:p-5",
        on && "border-[var(--tile)] ring-2 ring-[var(--tile)]",
      )}
    >
      <filter.icon aria-hidden className="pointer-events-none absolute -right-5 -top-5 size-28 text-[var(--tile)] opacity-10" />
      <span className="flex items-center gap-3">
        <span className="gym-dot grid size-11 shrink-0 place-items-center rounded-2xl">
          <filter.icon className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold uppercase tracking-[0.1em]">{filter.label}</span>
          <span className="block truncate text-xs text-muted-foreground">{filter.hint}</span>
        </span>
      </span>
      <span className="mt-4 block font-display text-5xl font-bold leading-none tabular-nums">{total.data ? total.data.count.toLocaleString("en-US") : total.error ? "—" : "…"}</span>
      <span aria-hidden className="mt-4 block h-1.5 rounded-full bg-[linear-gradient(90deg,var(--tile),transparent)]" />
    </button>
  );
}

function PayerAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <Avatar className={cn("size-11 ring-2 ring-[color-mix(in_oklab,var(--tile)_55%,transparent)] ring-offset-2 ring-offset-card", className)}>
      <AvatarFallback className="gym-dot font-semibold">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

function Fact({ icon: Icon, label, children, alert }: { icon: LucideIcon; label: string; children: React.ReactNode; alert?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg bg-background/60 text-[var(--tile)]", alert && "bg-alert/15 text-alert")}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
        <div className={cn("text-sm font-medium", alert && "text-alert")}>{children}</div>
      </div>
    </div>
  );
}

function RequestCard({ r, canDecide, onApprove, onReject }: { r: PaymentRequest; canDecide: boolean; onApprove: () => void; onReject: () => void }) {
  const open = r.status === "submitted" || r.status === "due" || r.status === "rejected";
  const waiting = r.status === "submitted";
  const late = r.status === "due" && Boolean(r.due_date) && String(r.due_date) < new Date().toLocaleDateString("en-CA");
  const reference = r.reference || (r.status === "rejected" ? r.rejected_reference : "");
  const look = statusLook(r.status);

  return (
    <li className="gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]" style={{ ...tint(late ? "var(--alert)" : look.color), "--other": r.status === "approved" ? MENU : GREEN } as React.CSSProperties}>
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
      <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_28%,var(--card)))] p-4">
        <look.icon aria-hidden className="pointer-events-none absolute -bottom-7 right-24 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
        <PayerAvatar name={r.subject_name} className="relative size-14" />
        <div className="relative min-w-0 flex-1">
          <p className="line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide">{r.subject_name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-semibold text-foreground">
              {r.subject_type === "freelancer" ? <Dumbbell className="size-3 text-[var(--other)]" /> : <Users className="size-3 text-[var(--other)]" />}
              {titleCase(r.subject_type)}
            </span>
            {r.member_phone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="size-3" /> {r.member_phone}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3.5 p-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <p className="font-display text-4xl font-semibold leading-none tabular-nums text-[var(--tile)]">{money(r.amount_due)}</p>
          <div className="flex flex-wrap justify-end gap-1.5">
            {r.customized_amount && (
              <Tone tone="warning">
                <Tag /> Expected {money(r.expected_amount)}
              </Tone>
            )}
            <StatusBadge status={late ? "overdue" : r.status} label={waiting ? "Awaiting approval" : undefined} />
          </div>
        </div>

        <div className="grid gap-3 rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_12%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-3.5 py-3 sm:grid-cols-2">
          <Fact icon={CalendarDays} label="Period">
            {date(r.period_start)} – {date(r.period_end)}
          </Fact>
          <Fact icon={CalendarClock} label="Due" alert={late}>
            {date(r.due_date)}
          </Fact>
          {r.method && (
            <Fact icon={DESK_METHODS.find((m) => m.key === r.method)?.icon ?? Wallet} label="Paid by">
              {methodLabel(r.method)}
            </Fact>
          )}
          {reference && (
            <Fact icon={Hash} label="Reference">
              <span className="flex items-center gap-1">
                <span className={cn("break-all font-mono", !r.reference && "text-muted-foreground line-through")}>{reference}</span>
                <CopyButton value={reference} label="Copy reference" />
              </span>
            </Fact>
          )}
        </div>

        {r.decided_at && (
          <p className="text-xs text-muted-foreground">
            {r.status === "rejected" ? "Rejected" : "Decided"} {dateTime(r.decided_at)}
            {r.decided_by_name ? ` by ${r.decided_by_name}` : ""}
            {r.decision_note ? <span className="font-medium text-foreground"> · “{r.decision_note}”</span> : null}
          </p>
        )}

        {canDecide && open && (
          <div className="mt-auto flex gap-2">
            {r.status !== "rejected" && (
              <Button variant="outline" className="gym-press h-10 flex-1 rounded-xl border-alert/40 text-alert hover:bg-alert/10 hover:text-alert" onClick={onReject}>
                <X /> Reject
              </Button>
            )}
            <Button className="gym-press h-10 flex-1 rounded-xl font-semibold" onClick={onApprove}>
              <Check /> Approve
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

export default function PaymentsPage() {
  const { can } = useAuth();
  const allowed = can("payments");
  const canDecide = can("payments", "approve");
  const [status, setStatus] = React.useState("submitted");
  const [subject, setSubject] = React.useState("");
  const list = useList<PaymentRequest>(allowed ? "/payment-requests/" : null, { status, subject });
  const [approving, setApproving] = React.useState<PaymentRequest | null>(null);
  const [rejecting, setRejecting] = React.useState<PaymentRequest | null>(null);
  const [version, setVersion] = React.useState(0);

  if (!allowed) return <NoAccess />;
  const chosen = statusLook(status);

  function refresh() {
    list.reload();
    setVersion((v) => v + 1);
  }

  return (
    <>
      <h1 className="sr-only">Payments</h1>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* "All requests" has no card; the list has a button for it. */}
        {FILTERS.filter((f) => f.key).map((f) => (
          <FilterTile key={f.key} filter={f} subject={subject} version={version} on={status === f.key} onPick={() => setStatus(f.key)} />
        ))}
      </div>

      <Divider />

      <section className="gym-chart p-4 sm:p-5" style={tint(GREEN)}>
        <header className="mb-4 flex flex-wrap items-center gap-3">
          <span className="gym-tile-icon grid size-9 place-items-center rounded-xl">
            <chosen.icon className="size-4.5" />
          </span>
          <div className="mr-auto">
            <h2 className="text-xl font-semibold uppercase leading-none">{chosen.label}</h2>
            <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
              {list.loading ? <LoadingText>Fetching requests…</LoadingText> : `${list.count.toLocaleString("en-US")} ${list.count === 1 ? "request" : "requests"}`}
            </p>
          </div>
          {status && (
            <Button variant="outline" className="gym-press h-10 rounded-xl px-3 font-semibold" onClick={() => setStatus("")}>
              <Layers /> All requests
            </Button>
          )}
        </header>

        <div className={FILTER_BAR}>
          <Filter icon={Users} label="Payer type">
            <Combobox label="Payer type" value={subject} onChange={setSubject} options={SUBJECTS} searchPlaceholder="Search payer types…" className="h-10 w-full" />
          </Filter>
        </div>

        {list.loading && !list.rows.length ? (
          <Loading />
        ) : list.error ? (
          <ErrorBox message={list.error} onRetry={list.reload} />
        ) : list.rows.length === 0 ? (
          <Empty title="All clear" hint={subject ? "No request matches this status and payer type." : chosen.empty} />
        ) : (
          <div>
            <ul className={cn("gym-fade-in grid gap-4 transition-opacity md:grid-cols-2", list.loading && "opacity-60")}>
              {list.rows.map((r) => (
                <RequestCard key={r.id} r={r} canDecide={canDecide} onApprove={() => setApproving(r)} onReject={() => setRejecting(r)} />
              ))}
            </ul>
            <Pager page={list.page} pages={list.pages} setPage={list.setPage} count={list.count} />
          </div>
        )}
      </section>

      <ApproveDialog req={approving} onClose={() => setApproving(null)} onDone={refresh} />
      <RejectDialog req={rejecting} onClose={() => setRejecting(null)} onDone={refresh} />
    </>
  );
}

/** Keeps the last request on screen while its dialog fades out. */
function useShown(req: PaymentRequest | null) {
  const [shown, setShown] = React.useState(req);
  if (req && req !== shown) setShown(req);
  return shown;
}

/** Who is paying, for which period, and how much. */
function Summary({ r, color }: { r: PaymentRequest; color: string }) {
  return (
    <div className="gym-tile p-4" style={tint(color)}>
      <div className="relative flex items-center gap-3">
        <PayerAvatar name={r.subject_name} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{r.subject_name}</p>
          <p className="text-xs text-muted-foreground">
            {date(r.period_start)} – {date(r.period_end)}
          </p>
        </div>
      </div>
      <div className="relative mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-dashed pt-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Amount</p>
          <p className="font-display text-4xl font-semibold leading-none tabular-nums text-[var(--tile)]">{money(r.amount_due)}</p>
        </div>
        {r.customized_amount && (
          <Tone tone="warning">
            <Tag /> Expected {money(r.expected_amount)}
          </Tone>
        )}
      </div>
    </div>
  );
}

function ApproveDialog({ req, onClose, onDone }: { req: PaymentRequest | null; onClose: () => void; onDone: () => void }) {
  const [method, setMethod] = React.useState("cash");
  const [reference, setReference] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const shown = useShown(req);
  React.useEffect(() => {
    if (!req) return;
    setMethod(req.method || "cash");
    setReference(req.reference || "");
    setError(null);
  }, [req]);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (!req) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/payment-requests/${req.id}/approve/`, {
        method: "POST",
        body: { method, reference: method === "cash" ? undefined : reference.trim() },
      });
      toast.success("Payment approved.");
      onDone();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={Boolean(req)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 text-xl font-semibold uppercase">
            <span className="gym-tile-icon grid size-9 place-items-center rounded-xl" style={tint("var(--success)")}>
              <Check className="size-4.5" />
            </span>
            Approve payment
          </DialogTitle>
          <DialogDescription>Confirm the money arrived, then approve.</DialogDescription>
        </DialogHeader>
        {shown && (
          <form onSubmit={go} className="grid gap-4">
            <Summary r={shown} color="var(--success)" />
            <MethodPicker value={method} onChange={setMethod} />
            {method !== "cash" && (
              <FormRow label="Reference number" htmlFor="ar" hint={`Check it against the ${method === "cbe" ? "bank" : "Telebirr"} message.`}>
                <Input id="ar" className="h-11 rounded-xl font-mono" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Transaction number" autoComplete="off" required />
              </FormRow>
            )}
            {error && (
              <p role="alert" className="rounded-xl border border-alert/40 bg-alert/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" className="gym-press h-11 rounded-xl font-semibold" disabled={busy}>
                <Check /> {busy ? "Approving…" : "Approve"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RejectDialog({ req, onClose, onDone }: { req: PaymentRequest | null; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const shown = useShown(req);
  React.useEffect(() => {
    if (req) setNote("");
  }, [req]);
  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (!req) return;
    setBusy(true);
    try {
      await api(`/payment-requests/${req.id}/reject/`, { method: "POST", body: { note } });
      toast.success("Payment rejected.");
      onDone();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={Boolean(req)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 text-xl font-semibold uppercase">
            <span className="gym-tile-icon grid size-9 place-items-center rounded-xl" style={tint("var(--alert)")}>
              <X className="size-4.5" />
            </span>
            Reject payment
          </DialogTitle>
          <DialogDescription>The reference is released so it can be corrected.</DialogDescription>
        </DialogHeader>
        {shown && (
          <form onSubmit={go} className="grid gap-4">
            <Summary r={shown} color="var(--alert)" />
            <div className="flex flex-wrap gap-2">
              {REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  aria-pressed={note === reason}
                  onClick={() => setNote(reason)}
                  className={cn(
                    "gym-press cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    note === reason ? "border-alert bg-alert/15 text-alert" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {reason}
                </button>
              ))}
            </div>
            <FormRow label="Reason (optional)" htmlFor="rn">
              <Input id="rn" className="h-11 rounded-xl" value={note} maxLength={240} onChange={(e) => setNote(e.target.value)} placeholder="Tell the payer what to fix" />
            </FormRow>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={onClose}>
                Keep it
              </Button>
              <Button type="submit" variant="destructive" className="gym-press h-11 rounded-xl font-semibold" disabled={busy}>
                <X /> {busy ? "Rejecting…" : "Reject"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
