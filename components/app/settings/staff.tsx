"use client";

import * as React from "react";
import { CalendarDays, Fingerprint, Pencil, Phone, Search, Star, Trash2, UserCheck, UserCog, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { tint } from "@/components/app/chart-bits";
import { Filter, FILTER_BAR } from "@/components/app/door/shared";
import { BASE_ROLES, StaffForm } from "@/components/app/settings/staff-form";
import { Combobox } from "@/components/app/pickers";
import { DialogBody, PersonAvatar, SearchBox, Section, type View } from "@/components/app/section-kit";
import { Empty, ErrorBox, Loading } from "@/components/app/ui-bits";
import type { FetchState } from "@/hooks/use-fetch";
import { useAuth } from "@/lib/auth";
import { api, errMsg } from "@/lib/api";
import { date, titleCase } from "@/lib/format";
import { roleLook } from "@/lib/role-look";
import type { CustomRole, Staff } from "@/lib/types";
import { cn } from "@/lib/utils";

export { BASE_ROLES };

export { roleLook };

const fullName = (s: Staff) => `${s.first_name} ${s.last_name}`.trim() || s.username;

const GREEN = "var(--primary)";
const MENU = "var(--page, #60a5fa)";

/** `editing` is owned by the page, which makes the "Add staff" button (`action`). */
export function StaffSettings({ view, action, list, roles, limit, editing, setEditing }: { view: View; action: React.ReactNode; list: FetchState<Staff[]>; roles: CustomRole[]; limit: number | null | undefined; editing: Staff | "new" | null; setEditing: (s: Staff | "new" | null) => void }) {
  const { can, user } = useAuth();
  const edit = can("staff", "edit");
  const remove = can("staff", "delete");
  const [role, setRole] = React.useState("");
  const [q, setQ] = React.useState("");
  const [stopping, setStopping] = React.useState<Staff | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [deleting, setDeleting] = React.useState<Staff | null>(null);
  const [consenting, setConsenting] = React.useState<Staff | null>(null);
  const [agreed, setAgreed] = React.useState(false);

  const rows = list.data ?? [];
  const active = rows.filter((s) => s.is_active).length;
  const term = q.trim().toLowerCase();
  const shown = rows
    .filter((s) => (!role || s.role === role) && (!term || `${fullName(s)} ${s.username} ${s.phone}`.toLowerCase().includes(term)))
    .sort((a, b) => Number(b.is_active) - Number(a.is_active) || fullName(a).localeCompare(fullName(b)));

  async function setActive(s: Staff, is_active: boolean) {
    setBusy(true);
    try {
      await api(`/staff/${s.id}/`, { method: "PATCH", body: { is_active } });
      toast.success(is_active ? "Account reactivated." : "Account deactivated.");
      setStopping(null);
      list.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function consent(s: Staff) {
    setBusy(true);
    try {
      const saved = await api<Staff>(`/staff/${s.id}/`, { method: "PATCH", body: { biometric_consent: true } });
      toast.success(saved.machine_id ? `Consent saved. Your door ID is #${saved.machine_id}.` : "Consent saved.");
      setConsenting(null);
      list.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function destroy(s: Staff) {
    setBusy(true);
    try {
      await api(`/staff/${s.id}/`, { method: "DELETE" });
      toast.success("Account deleted.");
      setDeleting(null);
      list.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Section
        view={view}
        subtitle={!list.data ? "Fetching staff…" : `${active} active${limit ? ` of ${limit} allowed` : ""} · ${rows.length - active} switched off`}
        tools={action}
      >
        <div className={cn(FILTER_BAR, "sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]")}>
          <Filter icon={Search} label="Search" className="[&>div]:w-full sm:[&>div]:w-full">
            <SearchBox label="Search staff" placeholder="Name or phone" value={q} onChange={setQ} />
          </Filter>
          <Filter icon={UserCog} label="Role">
            <Combobox
              label="Role"
              className="h-10 w-full"
              value={role}
              onChange={setRole}
              searchPlaceholder="Search roles…"
              options={[{ value: "", label: "All roles" }, ...["manager", ...BASE_ROLES].map((r) => ({ value: r, label: titleCase(r) }))]}
            />
          </Filter>
        </div>
        {list.error ? (
          <ErrorBox message={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <Loading />
        ) : shown.length === 0 ? (
          <Empty title={term || role ? "No one matches" : "No staff"} hint={term || role ? "Pick another role or search." : undefined} />
        ) : (
          <ul className={cn("gym-fade-in grid gap-4 md:grid-cols-2", list.loading && "opacity-60")}>
            {shown.map((s) => {
              const look = roleLook(s.role);
              const mine = s.id === user?.id;
              const trainer = s.role === "employee_trainer";
              const manageable = edit && s.role !== "manager";
              const chip = "flex min-w-0 items-center gap-1.5 rounded-full border bg-background/50 px-2.5 py-1 text-xs";
              return (
                <li key={s.id} style={{ ...tint(trainer ? GREEN : MENU), "--other": trainer ? MENU : GREEN } as React.CSSProperties} className="gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]">
                  <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
                  <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_28%,var(--card)))] p-4">
                    <look.icon aria-hidden className="pointer-events-none absolute -bottom-7 right-10 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
                    <PersonAvatar name={fullName(s)} photo={s.photo_url} className={cn("relative size-16", !s.is_active && "opacity-60 grayscale")} />
                    <div className="relative min-w-0 flex-1">
                      <h3 className="line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide">{fullName(s)}</h3>
                      <p className="truncate font-mono text-xs text-muted-foreground">@{s.username}</p>
                      <span className={"mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--tile)_50%,transparent)] bg-background/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--tile)]"}>
                        <span aria-hidden className={cn("size-1.5 rounded-full", s.is_active ? "bg-[var(--tile)]" : "bg-muted-foreground")} />
                        {s.is_active ? "Active" : "Off"}
                      </span>
                    </div>
                    {manageable && remove && !mine && (
                      <Button variant="ghost" size="icon-sm" className="gym-press relative -mr-1 shrink-0 self-start rounded-lg text-muted-foreground hover:bg-alert/15 hover:text-alert" aria-label={`Delete ${s.username}`} title="Delete account" onClick={() => setDeleting(s)}>
                        <Trash2 />
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col gap-3.5 p-4">
                    <div className="flex flex-wrap gap-2">
                      <span className={cn(chip, "border-[color-mix(in_oklab,var(--tile)_50%,transparent)] font-semibold text-[var(--tile)]")}>
                        <look.icon className="size-3.5 shrink-0" /> <span className="truncate">{s.custom_role_name ?? titleCase(s.role)}</span>
                      </span>
                      {s.specialty && (
                        <span className={chip}>
                          <Star className="size-3.5 shrink-0 text-[var(--other)]" /> <span className="truncate">{s.specialty}</span>
                        </span>
                      )}
                      {mine && <span className={cn(chip, "font-semibold")}>You</span>}
                    </div>
                    <dl className="grid gap-2 rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_12%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-3.5 py-3 text-sm">
                      {[
                        { icon: Phone, label: "Phone", value: s.phone || "No phone" },
                        { icon: Fingerprint, label: "Door ID", value: s.machine_id ? `#${s.machine_id}` : "No biometric consent" },
                        { icon: CalendarDays, label: "Since", value: date(s.date_joined) },
                      ].map((f) => (
                        <div key={f.label} className="flex items-center justify-between gap-3">
                          <dt className="flex items-center gap-2 text-xs text-muted-foreground">
                            <f.icon className="size-3.5 text-[var(--tile)]" /> {f.label}
                          </dt>
                          <dd className={cn("min-w-0 truncate font-semibold", f.label === "Door ID" && !s.machine_id && "text-xs text-alert")}>{f.value}</dd>
                        </div>
                      ))}
                    </dl>
                    {s.role === "manager" && mine && edit && !s.machine_id && (
                      <Button
                        size="sm"
                        className="gym-press mt-auto h-10 w-full rounded-xl font-semibold"
                        onClick={() => {
                          setAgreed(false);
                          setConsenting(s);
                        }}
                      >
                        <Fingerprint /> Give biometric consent
                      </Button>
                    )}
                    {manageable && (
                      <div className="mt-auto grid grid-cols-2 gap-2">
                        <Button size="sm" className="gym-press h-10 rounded-xl font-semibold" aria-label={`Edit ${s.username}`} onClick={() => setEditing(s)}>
                          <Pencil /> Edit
                        </Button>
                        {s.is_active ? (
                          <Button variant="outline" size="sm" className="gym-press h-10 rounded-xl border-alert/40 text-alert hover:bg-alert/10 hover:text-alert" aria-label={`Deactivate ${s.username}`} disabled={mine} onClick={() => setStopping(s)}>
                            <UserX /> Deactivate
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" className="gym-press h-10 rounded-xl border-success/40 text-success hover:bg-success/10 hover:text-success" aria-label={`Reactivate ${s.username}`} disabled={busy} onClick={() => setActive(s, true)}>
                            <UserCheck /> Reactivate
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <StaffForm staff={editing === "new" ? null : editing} roles={roles} onClose={() => setEditing(null)} onSaved={list.reload} />}
      </Dialog>
      <Dialog open={Boolean(consenting)} onOpenChange={(o) => !o && setConsenting(null)}>
        <DialogBody icon={Fingerprint} color="var(--success)" title="Biometric consent" description="Once you agree you get a door ID, and your attendance is recorded each time you scan in.">
          <label className="gym-press flex cursor-pointer items-start gap-3 rounded-2xl border border-success/30 bg-success/10 px-4 py-3.5 has-focus-visible:ring-2 has-focus-visible:ring-ring">
            <Checkbox checked={agreed} onCheckedChange={(c) => setAgreed(c === true)} className="mt-0.5 size-5 shrink-0 border-foreground/60" />
            <span className="text-sm font-medium">I agree to my fingerprint or face being enrolled on the gym&apos;s door device.</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={() => setConsenting(null)}>
              Cancel
            </Button>
            <Button type="button" className="gym-press h-11 rounded-xl font-semibold" disabled={!agreed || busy} onClick={() => consenting && consent(consenting)}>
              <Fingerprint /> {busy ? "Saving…" : "Get door ID"}
            </Button>
          </div>
        </DialogBody>
      </Dialog>
      <Dialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogBody icon={Trash2} color="var(--alert)" title="Delete account" description="This removes the account for good and cannot be undone. To only stop them signing in, deactivate it instead.">
          <p className="rounded-2xl border border-alert/30 bg-alert/10 px-4 py-3 font-semibold break-words">
            {deleting && fullName(deleting)}
            <span className="block font-mono text-xs font-normal text-muted-foreground">@{deleting?.username}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {deleting?.role === "employee_trainer" ? "Their clients, events and classes are left without a trainer. Plans and progress they wrote stay, without their name." : "Payments and other records they handled stay, without their name."}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" className="gym-press h-11 rounded-xl font-semibold" disabled={busy} onClick={() => deleting && destroy(deleting)}>
              <Trash2 /> {busy ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogBody>
      </Dialog>
      <Dialog open={Boolean(stopping)} onOpenChange={(o) => !o && setStopping(null)}>
        <DialogBody icon={UserX} color="var(--alert)" title="Deactivate account" description="They can no longer sign in. Their records stay, and you can reactivate the account later.">
          <p className="rounded-2xl border border-alert/30 bg-alert/10 px-4 py-3 font-semibold break-words">
            {stopping && fullName(stopping)}
            <span className="block font-mono text-xs font-normal text-muted-foreground">@{stopping?.username}</span>
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={() => setStopping(null)}>
              Keep active
            </Button>
            <Button type="button" variant="destructive" className="gym-press h-11 rounded-xl font-semibold" disabled={busy} onClick={() => stopping && setActive(stopping, false)}>
              <UserX /> {busy ? "Working…" : "Deactivate"}
            </Button>
          </div>
        </DialogBody>
      </Dialog>
    </>
  );
}
