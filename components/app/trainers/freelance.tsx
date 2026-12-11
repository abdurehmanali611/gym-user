"use client";
/* eslint-disable react-hooks/set-state-in-effect -- dialogs reset their form when opened */

import * as React from "react";
import { Check, Fingerprint, Handshake, Hourglass, Pencil, Phone, Play, ShieldCheck, Snowflake, Trash2, UserPlus, UserRound, Users, Wallet, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { Filter, FILTER_BAR } from "@/components/app/door/shared";
import { Combobox } from "@/components/app/pickers";
import { FormPart, FormShell, WithIcon } from "@/components/app/form-kit";
import { isValidPhoneNumber, PhoneField, toE164 } from "@/components/app/phone-field";
import { TrainerEnding, type Ending } from "@/components/app/trainers/freelance-actions";
import { CHIP, PANEL, PersonCard } from "@/components/app/trainers/person-card";
import { Empty, ErrorBox, FormRow, Loading, Pager } from "@/components/app/ui-bits";
import { DialogBody, SearchBox, Section, type View } from "@/components/app/section-kit";
import { useList } from "@/hooks/use-fetch";
import { api, ApiError, errMsg } from "@/lib/api";
import { money, titleCase } from "@/lib/format";
import { CYCLES, type Cycle, type Freelancer } from "@/lib/types";
import { cn } from "@/lib/utils";

// A frozen trainer keeps their place here but is switched off for a while.
const LINKS = [
  { key: "", label: "All", hint: "Every trainer, any status", params: {} },
  { key: "active", label: "Active", hint: "Working here now", params: { link_status: "active", status: "active" } },
  { key: "frozen", label: "Frozen", hint: "Away for a while", params: { link_status: "active", status: "inactive" } },
];

const isFrozen = (f: Freelancer) => f.link_status === "active" && f.status === "inactive";

const GREEN = "var(--primary)";
const MENU = "var(--page, var(--orange))";

/** Trainers who rent the branch's space. */
export function FreelanceTrainers({
  view,
  action,
  canEdit,
  canDelete,
  version,
  onChanged,
  onShowClients,
}: {
  view: View;
  /** The "Register freelancer" button, shown at the top of the list. */
  action?: React.ReactNode;
  canEdit: boolean;
  canDelete: boolean;
  /** Bumped when a trainer is registered from the page header. */
  version: number;
  onChanged: () => void;
  onShowClients: (trainer: number) => void;
}) {
  const [status, setStatus] = React.useState("");
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const list = useList<Freelancer>("/freelancers/", { ...LINKS.find((l) => l.key === status)!.params, q: debounced });
  const [seen, setSeen] = React.useState(version);
  if (seen !== version) {
    setSeen(version);
    list.reload();
  }
  const [ask, setAsk] = React.useState<{ trainer: Freelancer; kind: Ending } | null>(null);
  const [editing, setEditing] = React.useState<Freelancer | null>(null);

  function changed() {
    list.reload();
    onChanged();
  }

  const [waking, setWaking] = React.useState<number | null>(null);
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

  return (
    <Section
      view={view}
      title="Freelance trainers"
      subtitle={list.loading ? "Fetching trainers…" : `${list.count} ${list.count === 1 ? "trainer" : "trainers"}${debounced ? ` matching “${debounced}”` : ""}`}
      tools={action}
    >
      <div className={cn(FILTER_BAR, "sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]")}>
        <Filter icon={Search} label="Search" className="[&>div]:w-full sm:[&>div]:w-full">
          <SearchBox label="Search freelance trainers" placeholder="Name or phone" value={q} onChange={setQ} />
        </Filter>
        <Filter icon={Handshake} label="Status">
          <Combobox label="Status" className="h-10 w-full" value={status} onChange={setStatus} options={LINKS.map((l) => ({ value: l.key, label: l.label, hint: l.hint }))} searchPlaceholder="Search statuses…" />
        </Filter>
      </div>
      {list.loading && !list.rows.length ? (
        <Loading />
      ) : list.error ? (
        <ErrorBox message={list.error} onRetry={list.reload} />
      ) : list.rows.length === 0 ? (
        <Empty title={status === "frozen" ? "No frozen trainers" : "No freelance trainers"} hint={debounced ? "Try a different name or phone." : status === "frozen" ? "Freeze a trainer who is away for a while; they show up here." : "Register a trainer, or wait for a claim from the trainer app."} />
      ) : (
        <div>
          <ul className={cn("gym-fade-in grid gap-4 transition-opacity md:grid-cols-2", list.loading && "opacity-60")}>
            {list.rows.map((f) => {
              const frozen = isFrozen(f);
              const removed = f.link_status === "removed";
              const waiting = f.link_status === "pending";
              return (
                <PersonCard
                  key={f.id}
                  color={removed ? "var(--alert)" : frozen ? "#7dd3fc" : MENU}
                  other={GREEN}
                  mark={Handshake}
                  name={f.full_name}
                  href={`/trainers/freelance/${f.id}`}
                  line={
                    <>
                      <Phone className="size-3 shrink-0" /> <span className="truncate">{f.phone || "No phone"}</span>
                    </>
                  }
                  status={frozen ? "Frozen" : removed ? "Removed" : waiting ? "Waiting" : "Active"}
                  statusIcon={frozen ? Snowflake : removed ? Trash2 : waiting ? Hourglass : Check}
                  corner={
                    canDelete && (
                      <Button variant="ghost" size="icon-sm" className="gym-press rounded-lg text-muted-foreground hover:bg-alert/15 hover:text-alert" aria-label={`Delete ${f.full_name}`} onClick={() => setAsk({ trainer: f, kind: "delete" })}>
                        <Trash2 />
                      </Button>
                    )
                  }
                >
                  <div className="flex flex-wrap gap-2">
                    <span className={CHIP} title="Machine ID on the door device">
                      <Fingerprint className="size-3.5 shrink-0 text-[var(--tile)]" /> {f.machine_id ? `Door ID #${f.machine_id}` : "No door ID"}
                    </span>
                    <span className={CHIP}>
                      <Wallet className="size-3.5 shrink-0 text-[var(--other)]" /> {f.instruction ? `${money(f.instruction.amount)} · ${titleCase(f.instruction.billing_cycle)}` : "No fee set"}
                    </span>
                  </div>
                  <p className={cn(PANEL, "flex items-baseline gap-2")}>
                    <span className="font-display text-3xl font-semibold leading-none tabular-nums text-[var(--tile)]">{f.client_count}</span>
                    <span className="text-xs text-muted-foreground">synced {f.client_count === 1 ? "client" : "clients"}</span>
                  </p>
                  <div className="mt-auto flex gap-2">
                    <Button size="sm" className="gym-press h-10 flex-1 rounded-xl font-semibold" disabled={!f.client_count} onClick={() => onShowClients(f.id)}>
                      <Users /> Clients
                    </Button>
                    {canEdit && (
                      <Button variant="outline" size="sm" className="gym-press h-10 flex-1 rounded-xl" aria-label={`Edit ${f.full_name}`} onClick={() => setEditing(f)}>
                        <Pencil /> Edit
                      </Button>
                    )}
                    {canEdit && f.link_status === "active" && !frozen && (
                      <Button variant="outline" size="sm" className="gym-press h-10 flex-1 rounded-xl text-info hover:text-info" aria-label={`Freeze ${f.full_name}`} onClick={() => setAsk({ trainer: f, kind: "freeze" })}>
                        <Snowflake /> Freeze
                      </Button>
                    )}
                    {canEdit && frozen && (
                      <Button variant="outline" size="sm" className="gym-press h-10 flex-1 rounded-xl text-success hover:text-success" aria-label={`Reactivate ${f.full_name}`} disabled={waking === f.id} onClick={() => reactivate(f)}>
                        <Play /> Reactivate
                      </Button>
                    )}
                  </div>
                </PersonCard>
              );
            })}
          </ul>
          <Pager page={list.page} pages={list.pages} setPage={list.setPage} count={list.count} />
        </div>
      )}

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <EditTrainer key={editing.id} trainer={editing} onClose={() => setEditing(null)} onSaved={changed} />}
      </Dialog>
      <TrainerEnding ask={ask} onClose={() => setAsk(null)} onDone={changed} />
    </Section>
  );
}

/** Claims from the trainer app, waiting for a space fee. */
export function PendingClaims({ view, canEdit, onChanged }: { view: View; canEdit: boolean; onChanged: () => void }) {
  const list = useList<Freelancer>("/freelancers/", { link_status: "pending" });
  const [accepting, setAccepting] = React.useState<Freelancer | null>(null);
  return (
    <Section view={view} subtitle={list.loading ? "Fetching claims…" : `${list.count} ${list.count === 1 ? "claim" : "claims"} waiting`}>
      {list.loading && !list.rows.length ? (
        <Loading />
      ) : list.error ? (
        <ErrorBox message={list.error} onRetry={list.reload} />
      ) : list.rows.length === 0 ? (
        <Empty title="No pending claims" hint="When a trainer claims this gym from the trainer app, it shows up here." />
      ) : (
        <div>
          <ul className="gym-fade-in grid gap-4 md:grid-cols-2">
            {list.rows.map((f) => (
              <PersonCard
                key={f.id}
                color={view.color}
                other={GREEN}
                mark={Hourglass}
                name={f.full_name}
                line={
                  <>
                    <Phone className="size-3 shrink-0" /> <span className="truncate">{f.phone || "No phone"}</span>
                  </>
                }
                status="Waiting"
                statusIcon={Hourglass}
              >
                <p className={cn(PANEL, "text-xs text-muted-foreground")}>Claimed this gym from the trainer app and needs a space fee.</p>
                {canEdit ? (
                  <Button className="gym-press mt-auto h-10 rounded-xl font-semibold" onClick={() => setAccepting(f)}>
                    <Check /> Accept
                  </Button>
                ) : (
                  <span className="mt-auto text-xs text-muted-foreground">Needs edit access to accept</span>
                )}
              </PersonCard>
            ))}
          </ul>
          <Pager page={list.page} pages={list.pages} setPage={list.setPage} count={list.count} />
        </div>
      )}
      <Dialog open={Boolean(accepting)} onOpenChange={(o) => !o && setAccepting(null)}>
        {accepting && (
          <AcceptClaim
            trainer={accepting}
            onClose={() => setAccepting(null)}
            onAccepted={() => {
              list.reload();
              onChanged();
            }}
          />
        )}
      </Dialog>
    </Section>
  );
}

function FeeFields({ cycle, setCycle, amount, setAmount, error }: { cycle: Cycle; setCycle: (c: Cycle) => void; amount: string; setAmount: (a: string) => void; error?: string }) {
  return (
    <>
      <div className="grid gap-1.5">
        <p className="text-sm font-medium">Billing cycle</p>
        <div role="radiogroup" aria-label="Billing cycle" className="flex flex-wrap gap-2">
          {CYCLES.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={cycle === c}
              onClick={() => setCycle(c)}
              className={cn(
                "gym-press cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                cycle === c ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {titleCase(c)}
            </button>
          ))}
        </div>
      </div>
      <FormRow label="Space fee (ETB)" error={error} htmlFor="fee" hint="Flat amount, not per client.">
        <Input id="fee" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" className="h-14 rounded-xl font-display text-3xl font-semibold tabular-nums text-money md:text-3xl" value={amount} onChange={(e) => setAmount(e.target.value)} required />
      </FormRow>
    </>
  );
}

function Consent({ checked, onChange, error }: { checked: boolean; onChange: (c: boolean) => void; error?: string }) {
  return (
    <div className="grid gap-1.5">
      <label className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-sm", checked ? "border-success/50 bg-success/10" : "border-money/40 bg-money/10")}>
        <Checkbox checked={checked} onCheckedChange={(c) => onChange(c === true)} className="mt-0.5 size-4.5 border-foreground/60" />
        <span>The trainer consents to a fingerprint or face being enrolled on the door device.</span>
        <ShieldCheck className={cn("ml-auto size-5 shrink-0", checked ? "text-success" : "text-money")} />
      </label>
      {error && (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Buttons({ onClose, busy, label, busyLabel }: { onClose: () => void; busy: boolean; label: string; busyLabel: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={onClose}>
        Cancel
      </Button>
      <Button type="submit" className="gym-press h-11 rounded-xl font-semibold" disabled={busy}>
        <Check /> {busy ? busyLabel : label}
      </Button>
    </div>
  );
}

const NEEDS_CONSENT = "Consent to store a fingerprint or face on the door device is required.";

function AcceptClaim({ trainer, onClose, onAccepted }: { trainer: Freelancer; onClose: () => void; onAccepted: () => void }) {
  const [cycle, setCycle] = React.useState<Cycle>(trainer.instruction?.billing_cycle ?? "monthly");
  const [amount, setAmount] = React.useState(trainer.instruction?.amount ?? "");
  const [consent, setConsent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function accept(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) return setError(NEEDS_CONSENT);
    setBusy(true);
    setError(null);
    try {
      await api(`/freelancers/${trainer.id}/accept/`, { method: "POST", body: { billing_cycle: cycle, amount, biometric_consent: true } });
      toast.success("Claim accepted. A machine ID has been reserved.");
      onAccepted();
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogBody icon={Wallet} color="var(--money)" title={`Accept ${trainer.full_name}`} description="Set the space fee they pay this branch. A machine ID is reserved on acceptance.">
      <form onSubmit={accept} className="grid gap-4">
        <FeeFields cycle={cycle} setCycle={setCycle} amount={amount} setAmount={setAmount} />
        <Consent checked={consent} onChange={setConsent} />
        {error && (
          <p role="alert" className="rounded-xl border border-alert/40 bg-alert/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Buttons onClose={onClose} busy={busy} label="Accept claim" busyLabel="Accepting…" />
      </form>
    </DialogBody>
  );
}

/** Corrects a trainer's name, phone and space fee. */
export function EditTrainer({ trainer, onClose, onSaved }: { trainer: Freelancer; onClose: () => void; onSaved: () => void }) {
  const fee = trainer.instruction;
  const [start] = React.useState(() => toE164(trainer.phone));
  const [name, setName] = React.useState(trainer.full_name);
  const [phone, setPhone] = React.useState(start);
  const [cycle, setCycle] = React.useState<Cycle>(fee?.billing_cycle ?? "monthly");
  const [amount, setAmount] = React.useState(fee ? String(Number(fee.amount)) : "");
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setError(null);
    // An old number nobody touched is left exactly as it was stored.
    const moved = phone !== start;
    if (moved && !isValidPhoneNumber(phone)) return setErrors({ phone: "Enter a complete phone number." });
    setBusy(true);
    try {
      await api(`/freelancers/${trainer.id}/`, {
        method: "PATCH",
        body: { full_name: name.trim(), phone: moved ? phone : undefined, ...(fee ? { billing_cycle: cycle, amount } : {}) },
      });
      toast.success("Trainer updated.");
      onSaved();
      onClose();
    } catch (err) {
      const m: Record<string, string> = {};
      if (err instanceof ApiError && err.errors) {
        for (const [k, v] of Object.entries(err.errors)) m[k] = Array.isArray(v) ? v.join(" ") : String(v);
      }
      setErrors(m);
      setError(errMsg(err));
      setBusy(false);
    }
  }

  const named = Boolean(name.trim());

  return (
    <FormShell
      color="var(--orange)"
      name={name.trim()}
      fallbackTitle="Edit trainer"
      badge={
        <>
          <Handshake className="size-3.5" /> Freelance trainer
          {trainer.machine_id ? <span className="font-medium text-foreground">· ID #{trainer.machine_id}</span> : null}
        </>
      }
      description={fee ? "A new fee applies to payments asked from now on; one already open keeps its amount." : "This trainer has no space fee yet."}
      editing
      onSubmit={save}
      onClose={onClose}
      error={error && !Object.values(errors).some(Boolean) ? error : null}
      busy={busy}
      submitLabel="Save changes"
    >
      <FormPart step={1} done={named && Boolean(phone || trainer.phone)} icon={UserRound} title="Trainer details" hint="Who they are and how to reach them." color="var(--orange)">
        <FormRow label="Full name" required error={errors.full_name} htmlFor="en">
          <WithIcon icon={UserRound} id="en" value={name} onChange={(e) => setName(e.target.value)} required />
        </FormRow>
        <FormRow label="Phone" className="min-w-0" error={errors.phone} htmlFor="ep">
          <PhoneField
            id="ep"
            value={phone}
            onChange={(v) => {
              setPhone(v);
              setErrors((m) => (m.phone ? { ...m, phone: "" } : m));
            }}
          />
        </FormRow>
      </FormPart>
      {fee && (
        <FormPart step={2} done={Number(amount) > 0} icon={Wallet} title="Space fee" hint="What they pay to train their clients here." color="var(--primary)">
          <div className="grid gap-4 sm:col-span-2">
            <FeeFields cycle={cycle} setCycle={setCycle} amount={amount} setAmount={setAmount} error={errors.amount} />
          </div>
        </FormPart>
      )}
    </FormShell>
  );
}

/** Registers a freelance trainer, then shows the machine ID to enrol them under. */
export function RegisterTrainer({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [ref, setRef] = React.useState("");
  const [cycle, setCycle] = React.useState<Cycle>("monthly");
  const [amount, setAmount] = React.useState("");
  const [consent, setConsent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<Freelancer | null>(null);
  React.useEffect(() => {
    if (!open) return;
    setName("");
    setPhone("");
    setRef("");
    setCycle("monthly");
    setAmount("");
    setConsent(false);
    setErrors({});
    setError(null);
    setDone(null);
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidPhoneNumber(phone)) return setErrors({ phone: "Enter a complete phone number." });
    if (!consent) return setErrors({ biometric_consent: NEEDS_CONSENT });
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const f = await api<Freelancer>("/freelancers/", {
        method: "POST",
        body: { full_name: name.trim(), phone, trainer_ref: ref.trim() || undefined, billing_cycle: cycle, amount, biometric_consent: true },
      });
      setDone(f);
      onCreated();
    } catch (err) {
      const m: Record<string, string> = {};
      if (err instanceof ApiError && err.errors) {
        for (const [k, v] of Object.entries(err.errors)) m[k] = Array.isArray(v) ? v.join(" ") : String(v);
      }
      setErrors(m);
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  const field = "h-11 rounded-xl";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {done ? (
        <DialogBody icon={Fingerprint} color="var(--primary)" title="Trainer registered" description={`Enrol ${done.full_name} on the door device under this machine ID.`}>
          <div className="rounded-2xl border border-primary/35 bg-primary/10 py-6 text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Machine ID</p>
            <p className="font-display text-7xl font-bold leading-none text-primary">#{done.machine_id ?? "—"}</p>
          </div>
          <Button className="gym-press h-11 rounded-xl font-semibold" onClick={onClose}>
            Done
          </Button>
        </DialogBody>
      ) : (
        <DialogBody icon={UserPlus} color="var(--people)" title="Register freelance trainer" description="Reserves a machine ID and sets the space fee they pay this branch.">
          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormRow label="Full name" error={errors.full_name} htmlFor="tn">
                <Input id="tn" className={field} value={name} onChange={(e) => setName(e.target.value)} required />
              </FormRow>
              <FormRow label="Phone" error={errors.phone} htmlFor="tp">
                <PhoneField
                  id="tp"
                  value={phone}
                  onChange={(v) => {
                    setPhone(v);
                    setErrors((m) => (m.phone ? { ...m, phone: "" } : m));
                  }}
                />
              </FormRow>
            </div>
            <FormRow label="Trainer app ID (optional)" error={errors.trainer_ref} htmlFor="tr" hint="Links them to their trainer-app account when they claim this gym.">
              <Input id="tr" className={cn(field, "font-mono")} value={ref} onChange={(e) => setRef(e.target.value)} />
            </FormRow>
            <FeeFields cycle={cycle} setCycle={setCycle} amount={amount} setAmount={setAmount} error={errors.amount} />
            <Consent checked={consent} onChange={setConsent} error={errors.biometric_consent} />
            {error && !Object.values(errors).some(Boolean) && (
              <p role="alert" className="rounded-xl border border-alert/40 bg-alert/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            <Buttons onClose={onClose} busy={busy} label="Register" busyLabel="Registering…" />
          </form>
        </DialogBody>
      )}
    </Dialog>
  );
}
