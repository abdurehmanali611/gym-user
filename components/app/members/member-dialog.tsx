"use client";

import * as React from "react";
import Link from "next/link";
import { Banknote, Building2, Check, CircleCheck, Fingerprint, KeyRound, LayoutList, Mars, Pencil, ScanFace, Smartphone, StickyNote, UserPlus, UserRound, Venus, Wallet, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { tint } from "@/components/app/chart-bits";
import { useIssueCredentials } from "@/components/app/credentials-dialog";
import { Spin } from "@/components/app/loaders";
import { PhotoPicker } from "@/components/app/members/photo-picker";
import { isValidPhoneNumber, PhoneField, toE164 } from "@/components/app/phone-field";
import { DatePicker } from "@/components/app/pickers";
import { FormError } from "@/components/app/section-kit";
import { FormRow, Loading, Tone } from "@/components/app/ui-bits";
import { useFetch } from "@/hooks/use-fetch";
import { api, ApiError, errMsg, type Page } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { isoDay, money, titleCase } from "@/lib/format";
import type { Instruction, Member, Plan } from "@/lib/types";
import { cn } from "@/lib/utils";

/** How a first payment can be taken. */
const METHODS = [
  { key: "cash", label: "Cash", icon: Banknote },
  { key: "telebirr", label: "Telebirr", icon: Smartphone },
  { key: "cbe", label: "CBE", icon: Building2 },
];
const GENDERS = [
  { key: "male", label: "Male", icon: Mars, color: "var(--info)" },
  { key: "female", label: "Female", icon: Venus, color: "var(--pink)" },
];
/** Days before the deadline that a payment request opens, by cycle (as the server sets it at registration). */
const ASK_DAYS: Record<string, number> = { daily: 0, weekly: 2, monthly: 5, quarterly: 7, yearly: 14 };
const OLDEST_BIRTH = new Date(1930, 0, 1);
const INPUT = "h-11 rounded-xl";
const CHOICE = "gym-press cursor-pointer rounded-2xl border text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring";
const CHOSEN = "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_16%,var(--card))] shadow-lg shadow-[color-mix(in_oklab,var(--tile)_18%,transparent)]";

function Part({ title, icon: Icon, color, children }: { title: string; icon: LucideIcon; color: string; children: React.ReactNode }) {
  return (
    <section className="gym-chart rounded-2xl p-4" style={tint(color)}>
      <h3 className="mb-3.5 flex items-center gap-2.5 text-base font-semibold uppercase leading-none">
        <span className="gym-tile-icon grid size-8 place-items-center rounded-xl">
          <Icon className="size-4" />
        </span>
        {title}
      </h3>
      <div>{children}</div>
    </section>
  );
}

function Frame({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description: string; children: React.ReactNode }) {
  return (
    <>
      <DialogHeader className="border-b bg-linear-to-r from-people/18 via-pink/8 to-transparent px-5 py-4 text-left">
        <DialogTitle className="flex items-center gap-3 pr-8 text-2xl font-semibold uppercase">
          <span className="gym-tile-icon grid size-11 shrink-0 place-items-center rounded-2xl" style={tint("var(--people)")}>
            <Icon className="size-5" />
          </span>
          {title}
        </DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {children}
    </>
  );
}

/** Registers a new member, or edits `member` when one is given. */
export function MemberDialog({ open, onOpenChange, member, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; member?: Member | null; onSaved: () => void }) {
  // Bumped by "Register another": the form below starts empty again.
  const [round, setRound] = React.useState(0);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* A stray click outside must not throw away a half-filled form. */}
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="flex max-h-[94dvh] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-3xl">
        <MemberForm key={round} member={member ?? null} onClose={() => onOpenChange(false)} onSaved={onSaved} onAgain={() => setRound((n) => n + 1)} />
      </DialogContent>
    </Dialog>
  );
}

function MemberForm({ member, onClose, onSaved, onAgain }: { member: Member | null; onClose: () => void; onSaved: () => void; onAgain: () => void }) {
  const { can } = useAuth();
  const editing = Boolean(member);
  const plans = useFetch<Page<Plan>>(can("plans") ? "/plans/" : null, { page: 1 });
  const [today] = React.useState(() => isoDay(new Date()));
  const [startPhone] = React.useState(() => (member ? toE164(member.phone) : ""));
  const [form, setForm] = React.useState(() => ({
    full_name: member?.full_name ?? "",
    phone: startPhone,
    gender: member?.gender ?? "",
    birth_date: member?.birth_date ?? "",
    joined_on: member?.joined_on ?? isoDay(new Date()),
    plan: member?.plan ? String(member.plan) : "",
    notes: member?.notes ?? "",
    consent: member?.biometric_consent ?? false,
    rebill: true,
    takePayment: false,
    method: "cash",
    reference: "",
  }));
  const [photo, setPhoto] = React.useState(member?.photo_url ?? "");
  const [uploading, setUploading] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [created, setCreated] = React.useState<Member | null>(null);

  const set = (k: keyof typeof form, v: string | boolean) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: "" } : e));
  };
  // A member keeps a plan that has since been retired, so it stays among the choices.
  const offered = (plans.data?.results ?? []).filter((p) => p.is_active || p.id === member?.plan);
  const plan = offered.find((p) => String(p.id) === form.plan);
  const planChanged = editing && form.plan !== (member?.plan ? String(member.plan) : "");
  const canRebill = can("instructions", "edit") && can("instructions", "create");
  const phoneKept = editing && form.phone === startPhone;

  /** Moves the agreed amount to the newly chosen plan. */
  async function rebill(id: number, p: Plan) {
    const found = (await api<Page<Instruction>>("/payment-instructions/", { params: { member: id } })).results[0];
    const terms = { billing_cycle: p.cycle, amount: p.price, start_ask_days: ASK_DAYS[p.cycle] ?? 3 };
    if (found) await api(`/payment-instructions/${found.id}/`, { method: "PATCH", body: terms });
    else await api("/payment-instructions/", { method: "POST", body: { ...terms, member: id, is_prepayment: true } });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const wrong: Record<string, string> = {};
    if (!form.full_name.trim()) wrong.full_name = "Enter the member's name.";
    if (!phoneKept && !(form.phone && isValidPhoneNumber(form.phone))) wrong.phone = "Enter a complete phone number.";
    if (!editing && !form.consent) wrong.biometric_consent = "Consent to store a fingerprint or face on the door device is required.";
    if (form.takePayment && !form.plan) wrong.plan = "Choose a plan to record the first payment.";
    if (form.takePayment && form.method !== "cash" && !form.reference.trim()) wrong.reference = "Enter the reference number.";
    setErrors(wrong);
    if (Object.keys(wrong).length) return setFormError("Check the fields marked above.");

    const body: Record<string, unknown> = {
      full_name: form.full_name.trim(),
      biometric_consent: form.consent,
      joined_on: form.joined_on || undefined,
      notes: form.notes.trim(),
      gender: form.gender,
      birth_date: form.birth_date || null,
      photo_url: photo,
    };
    if (!phoneKept) body.phone = form.phone;
    if (!editing || planChanged) body.plan = form.plan ? Number(form.plan) : null;
    if (form.takePayment) body.first_payment = { method: form.method, reference: form.method === "cash" ? undefined : form.reference.trim() };

    setBusy(true);
    try {
      if (member) {
        await api(`/members/${member.id}/`, { method: "PATCH", body });
        if (planChanged && plan && form.rebill && canRebill) {
          try {
            await rebill(member.id, plan);
          } catch (err) {
            toast.error(`Saved, but billing kept the old amount: ${errMsg(err)}`);
          }
        }
        toast.success("Member updated.");
        onSaved();
        onClose();
      } else {
        setCreated(await api<Member>("/members/", { method: "POST", body }));
        onSaved();
      }
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const m: Record<string, string> = {};
        for (const [k, v] of Object.entries(err.errors)) m[k] = Array.isArray(v) ? v.join(" ") : String(v);
        setErrors(m);
      }
      setFormError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  if (created) return <Registered member={created} onAgain={onAgain} onClose={onClose} />;

  const choices = [{ id: "", name: "No plan", cycle: "", price: "" }, ...offered.map((p) => ({ id: String(p.id), name: p.name, cycle: p.cycle, price: p.price }))];

  return (
    <Frame
      icon={editing ? Pencil : UserPlus}
      title={editing ? "Edit member" : "Register member"}
      description={editing ? `${member!.full_name} · machine ID #${member!.machine_id}` : "A machine ID is reserved when you register; enroll the finger or face under it on the door device."}
    >
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 *:shrink-0 sm:p-5">
          <Part title="Who is joining" icon={UserRound} color="var(--people)">
            <div className="grid gap-5 md:grid-cols-[14rem_minmax(0,1fr)]">
              <PhotoPicker name={form.full_name} value={photo} onChange={setPhoto} onBusy={setUploading} />
              <div className="grid content-start gap-4 sm:grid-cols-2">
                <FormRow label="Full name" error={errors.full_name} htmlFor="m-name" className="sm:col-span-2">
                  <Input id="m-name" className={INPUT} placeholder="First and father's name" autoComplete="off" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} />
                </FormRow>
                <FormRow
                  label="Phone"
                  error={errors.phone}
                  htmlFor="m-phone"
                  className="sm:col-span-2"
                  hint={member?.has_login ? "The app login keeps the number it was created with." : phoneKept && !startPhone ? `Saved as ${member?.phone}. Type to replace it.` : "Also becomes the member's login username."}
                >
                  <PhoneField id="m-phone" value={form.phone} onChange={(v) => set("phone", v)} />
                </FormRow>
                <div className="grid content-start gap-1.5 sm:col-span-2">
                  <p id="m-gender" className="text-sm font-medium">
                    Gender
                  </p>
                  <RadioGroup aria-labelledby="m-gender" value={form.gender} onValueChange={(v) => set("gender", v)} className="grid-cols-2 gap-2.5">
                    {GENDERS.map((g) => (
                      <label key={g.key} style={tint(g.color)} className={cn("flex h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-sm font-semibold transition-colors", form.gender === g.key ? CHOSEN : "hover:border-[color-mix(in_oklab,var(--tile)_55%,var(--border))]")}>
                        <RadioGroupItem value={g.key} />
                        {g.label}
                        <g.icon className="ml-auto size-4 text-[var(--tile)]" />
                      </label>
                    ))}
                  </RadioGroup>
                </div>
                <FormRow label="Birth date (optional)" error={errors.birth_date} htmlFor="m-birth">
                  <div className="flex min-w-0 gap-1.5">
                    <DatePicker id="m-birth" label="Birth date" value={form.birth_date} onChange={(d) => set("birth_date", d)} from={OLDEST_BIRTH} max={today} openOn={new Date(2000, 0, 1)} className="flex-1" />
                    {form.birth_date && (
                      <Button type="button" variant="ghost" size="icon" aria-label="Clear birth date" className="size-11 shrink-0 rounded-xl text-muted-foreground" onClick={() => set("birth_date", "")}>
                        <X />
                      </Button>
                    )}
                  </div>
                </FormRow>
                <FormRow label="Joined on" error={errors.joined_on} htmlFor="m-joined">
                  <DatePicker id="m-joined" label="Joined on" value={form.joined_on} onChange={(d) => set("joined_on", d)} className="w-full" />
                </FormRow>
              </div>
            </div>
          </Part>

          <Part title="Membership plan" icon={LayoutList} color="var(--primary)">
            {plans.loading && !plans.data ? (
              <Loading compact />
            ) : (
              <div role="radiogroup" aria-label="Plan" className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-2.5">
                {choices.map((c) => {
                  const on = form.plan === c.id;
                  return (
                    <button key={c.id} type="button" role="radio" aria-checked={on} onClick={() => set("plan", c.id)} className={cn(CHOICE, "relative p-3.5", on ? CHOSEN : "hover:border-[color-mix(in_oklab,var(--tile)_55%,var(--border))]")}>
                      {on && <CircleCheck className="absolute right-2.5 top-2.5 size-4.5 text-[var(--tile)]" />}
                      <span className="block truncate pr-5 text-sm font-semibold">{c.name}</span>
                      <span className="mt-1.5 block break-words font-display text-xl font-semibold leading-tight tabular-nums text-[var(--tile)]">{c.price ? money(c.price) : "—"}</span>
                      <span className="block text-xs text-muted-foreground">{c.cycle ? titleCase(c.cycle) : "Choose one later"}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {plans.error && <p className="mt-2 text-xs text-destructive">{plans.error}</p>}
            {errors.plan && (
              <p role="alert" className="mt-2 text-xs text-destructive">
                {errors.plan}
              </p>
            )}
            {planChanged && plan && canRebill && (
              <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-2xl border border-money/40 bg-money/10 p-3 text-sm">
                <Checkbox checked={form.rebill} onCheckedChange={(c) => set("rebill", c === true)} className="mt-0.5" />
                <span>
                  <span className="block font-semibold">Bill {money(plan.price)} {titleCase(plan.cycle).toLowerCase()} from now on</span>
                  <span className="block text-xs text-muted-foreground">Requests already open keep their amount.</span>
                </span>
              </label>
            )}
          </Part>

          <Part title={editing ? "Consent and notes" : "Consent, payment and notes"} icon={editing ? StickyNote : Wallet} color="var(--money)">
            <div className="grid gap-3">
              <label className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors", form.consent ? "border-success/50 bg-success/10" : errors.biometric_consent ? "border-destructive/60" : "")}>
                <Checkbox checked={form.consent} onCheckedChange={(c) => set("consent", c === true)} className="mt-0.5" />
                <span className="text-sm">
                  <span className="flex items-center gap-2 font-semibold">
                    <ScanFace className="size-4 text-success" /> Biometric consent
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">The member agrees to enroll a fingerprint or face on the door device. Our servers keep only the machine ID.</span>
                </span>
              </label>
              {errors.biometric_consent && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.biometric_consent}
                </p>
              )}

              {!editing && (
                <div className={cn("grid gap-3.5 rounded-2xl border p-3.5", form.takePayment && "border-money/50 bg-money/10")}>
                  <label className="flex cursor-pointer items-center gap-3">
                    <Checkbox checked={form.takePayment} onCheckedChange={(c) => set("takePayment", c === true)} />
                    <span className="text-sm font-semibold">Record the first payment now{plan ? ` (${money(plan.price)})` : ""}</span>
                  </label>
                  {form.takePayment && (
                    <>
                      <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-3 gap-2.5">
                        {METHODS.map((m) => {
                          const on = form.method === m.key;
                          return (
                            <button key={m.key} type="button" role="radio" aria-checked={on} onClick={() => set("method", m.key)} className={cn(CHOICE, "flex flex-col items-center gap-1.5 bg-card px-2 py-2.5 text-sm font-semibold", on && CHOSEN)}>
                              <m.icon className={cn("size-5", on && "text-[var(--tile)]")} /> {m.label}
                            </button>
                          );
                        })}
                      </div>
                      {form.method !== "cash" && (
                        <FormRow label="Reference number" error={errors.reference} htmlFor="m-ref" hint="Must be unique across the whole system.">
                          <Input id="m-ref" className={cn(INPUT, "font-mono")} value={form.reference} onChange={(e) => set("reference", e.target.value)} />
                        </FormRow>
                      )}
                      {errors.first_payment && <p className="text-xs text-destructive">{errors.first_payment}</p>}
                    </>
                  )}
                </div>
              )}

              <FormRow label="Notes (optional)" htmlFor="m-notes" error={errors.notes}>
                <Textarea id="m-notes" maxLength={240} className="rounded-xl" placeholder="Anything the front desk should know" rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
              </FormRow>
            </div>
          </Part>
        </div>

        <footer className="grid gap-2.5 border-t bg-muted/30 px-4 py-3 sm:px-5">
          <FormError message={formError} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl px-5" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="gym-press h-11 rounded-xl px-5 font-semibold" disabled={busy || uploading}>
              {busy ? <Spin /> : editing ? <Check /> : <UserPlus />} {busy ? "Saving…" : editing ? "Save changes" : "Register member"}
            </Button>
          </div>
        </footer>
      </form>
    </Frame>
  );
}

function Registered({ member, onAgain, onClose }: { member: Member; onAgain: () => void; onClose: () => void }) {
  const { can } = useAuth();
  const [hasLogin, setHasLogin] = React.useState(member.has_login);
  const { issue, busy, dialog } = useIssueCredentials(member.id, () => setHasLogin(true));
  return (
    <Frame icon={Check} title="Member registered" description={`${member.full_name} is on the list.`}>
      <div className="min-h-0 overflow-y-auto p-5">
        <div className="gym-tile gym-fade-in rounded-3xl p-6 text-center" style={tint("var(--success)")}>
          <p className="relative flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
            <Fingerprint className="size-4 text-primary" /> Machine ID
          </p>
          <p className="relative font-display text-8xl font-bold leading-none text-primary" data-testid="machine-id">
            {member.machine_id}
          </p>
          <p className="relative mt-3 text-sm">
            Enroll <span className="font-semibold">{member.full_name}</span> under this ID on the door device now.
          </p>
          <div className="relative mt-3 flex flex-wrap justify-center gap-2">
            <Tone tone="people">{member.plan_name ?? "No plan assigned"}</Tone>
            {hasLogin && <Tone tone="info">Login issued</Tone>}
          </div>
        </div>
      </div>
      <footer className="flex flex-wrap justify-end gap-2 border-t bg-muted/30 px-5 py-3">
        {can("members", "edit") && !hasLogin && (
          <Button variant="outline" className="gym-press h-11 rounded-xl" onClick={issue} disabled={busy}>
            <KeyRound /> {busy ? "Creating…" : "Issue login"}
          </Button>
        )}
        <Button asChild variant="outline" className="gym-press h-11 rounded-xl">
          <Link href={`/members/${member.id}`} onClick={onClose}>
            Open profile
          </Link>
        </Button>
        <Button variant="outline" className="gym-press h-11 rounded-xl" onClick={onAgain}>
          <UserPlus /> Register another
        </Button>
        <Button className="gym-press h-11 rounded-xl px-5 font-semibold" onClick={onClose}>
          Done
        </Button>
      </footer>
      {dialog}
    </Frame>
  );
}
