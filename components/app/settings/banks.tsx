"use client";

import * as React from "react";
import { Handshake, Landmark, Pencil, Plus, Search, Smartphone, Trash2, UsersRound, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { Filter, FILTER_BAR } from "@/components/app/door/shared";
import { Spin } from "@/components/app/loaders";
import { DialogBody, FormButtons, FormError, SearchBox, Section, type View } from "@/components/app/section-kit";
import { CopyButton, Empty, ErrorBox, FormRow, Loading } from "@/components/app/ui-bits";
import type { FetchState } from "@/hooks/use-fetch";
import { useAuth } from "@/lib/auth";
import { api, errMsg } from "@/lib/api";
import { fieldErrors } from "@/lib/errors";
import type { BankAccount } from "@/lib/types";
import { cn } from "@/lib/utils";

const GREEN = "var(--primary)";
const MENU = "var(--page, #60a5fa)";

const BANKS = {
  cbe: { label: "CBE", full: "Commercial Bank of Ethiopia", icon: Landmark, color: "var(--people)", number: "Account number" },
  telebirr: { label: "Telebirr", full: "Mobile money", icon: Smartphone, color: "var(--info)", number: "Telebirr number" },
};

const AUDIENCES: { key: BankAccount["audience"]; label: string; hint: string; icon: LucideIcon; color: string }[] = [
  { key: "everyone", label: "Everyone", hint: "Members and freelancers", icon: UsersRound, color: "var(--primary)" },
  { key: "members", label: "Members", hint: "Members only", icon: UsersRound, color: "var(--lime)" },
  { key: "freelancers", label: "Freelancers", hint: "Freelance trainers only", icon: Handshake, color: "var(--people)" },
];

export function BankSettings({ view, action, list, editing, setEditing }: { view: View; action: React.ReactNode; list: FetchState<BankAccount[]>; editing: BankAccount | "new" | null; setEditing: (b: BankAccount | "new" | null) => void }) {
  const { can } = useAuth();
  const rows = list.data ?? [];
  const [q, setQ] = React.useState("");
  const term = q.trim().toLowerCase();
  const shown = rows.filter((a) => !term || a.account_name.toLowerCase().includes(term));
  const [removing, setRemoving] = React.useState<BankAccount | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [removeError, setRemoveError] = React.useState<string | null>(null);

  async function remove() {
    if (!removing) return;
    setBusy(true);
    setRemoveError(null);
    try {
      await api(`/bank-accounts/${removing.id}/`, { method: "DELETE" });
      toast.success("Bank account deleted.");
      setRemoving(null);
      list.reload();
    } catch (e) {
      setRemoveError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Section view={view} subtitle="Where members and freelance trainers pay by CBE or Telebirr" tools={action}>
        <div className={FILTER_BAR}>
          <Filter icon={Search} label="Search" className="[&>div]:w-full sm:[&>div]:w-full">
            <SearchBox label="Search bank accounts by account name" placeholder="Account name" value={q} onChange={setQ} />
          </Filter>
        </div>
        {list.error ? (
          <ErrorBox message={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty title="No bank accounts" hint="Add your CBE and Telebirr accounts." />
        ) : shown.length === 0 ? (
          <Empty title="No account matches" hint="Try another name." />
        ) : (
          <ul className={cn("gym-fade-in grid gap-4 md:grid-cols-2", list.loading && "opacity-60")}>
            {shown.map((a) => {
              const look = BANKS[a.bank] ?? BANKS.cbe;
              const mobile = a.bank === "telebirr";
              const payers = AUDIENCES.find((x) => x.key === a.audience) ?? AUDIENCES[0];
              return (
                <li key={a.id} style={{ ...tint(mobile ? GREEN : MENU), "--other": mobile ? MENU : GREEN } as React.CSSProperties} className="gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]">
                  <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
                  <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_28%,var(--card)))] p-4">
                    <look.icon aria-hidden className="pointer-events-none absolute -bottom-7 right-10 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
                    <span className={cn("relative grid size-16 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,color-mix(in_oklab,var(--tile)_85%,#000),color-mix(in_oklab,var(--tile)_45%,#000))] text-white shadow-[0_14px_26px_-12px_var(--tile)]", !a.is_active && "opacity-60 grayscale")}>
                      <look.icon className="size-7" />
                    </span>
                    <div className="relative min-w-0 flex-1">
                      <h3 className="font-display text-xl font-semibold uppercase leading-tight tracking-wide">{look.label}</h3>
                      <p className="truncate text-xs text-muted-foreground">{look.full}</p>
                      <span className={"mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--tile)_50%,transparent)] bg-background/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--tile)]"}>
                        <span aria-hidden className={cn("size-1.5 rounded-full", a.is_active ? "bg-[var(--tile)]" : "bg-muted-foreground")} />
                        {a.is_active ? "Shown" : "Hidden"}
                      </span>
                    </div>
                    {can("bank_accounts", "delete") && (
                      <Button variant="ghost" size="icon-sm" className="gym-press relative -mr-1 shrink-0 self-start rounded-lg text-muted-foreground hover:bg-alert/15 hover:text-alert" aria-label={`Delete ${look.label} ${a.account_number}`} onClick={() => setRemoving(a)}>
                        <Trash2 />
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col gap-3.5 p-4">
                    <div className="rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_14%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-4 py-3">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{look.number}</p>
                      <p className="flex items-center justify-between gap-2">
                        <span className="min-w-0 break-all font-mono text-2xl font-semibold tracking-wide text-[var(--tile)]">{a.account_number}</span>
                        <CopyButton value={a.account_number} label="Copy number" />
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold uppercase">{a.account_name}</p>
                    </div>
                    <span className="flex w-fit max-w-full items-center gap-1.5 rounded-full border bg-background/50 px-2.5 py-1 text-xs">
                      <payers.icon className="size-3.5 shrink-0 text-[var(--tile)]" /> <span className="truncate">For {payers.hint.toLowerCase()}</span>
                    </span>
                    {can("bank_accounts", "edit") && (
                      <Button variant="outline" size="sm" className="gym-press mt-auto h-10 w-full rounded-xl" aria-label={`Edit ${look.label} ${a.account_number}`} onClick={() => setEditing(a)}>
                        <Pencil /> Edit
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <Dialog
        open={Boolean(removing)}
        onOpenChange={(o) => {
          if (o || busy) return;
          setRemoveError(null);
          setRemoving(null);
        }}
      >
        {removing && (
          <DialogBody icon={Trash2} color="var(--alert)" title="Delete bank account" description="Members and trainers stop seeing it when they pay. Payments already made are not affected. This cannot be undone.">
            <p className="break-words rounded-2xl border border-alert/30 bg-alert/10 px-4 py-3 font-semibold">
              {BANKS[removing.bank]?.label ?? removing.bank} · <span className="font-mono">{removing.account_number}</span>
              <span className="block text-xs font-normal uppercase text-muted-foreground">{removing.account_name}</span>
            </p>
            <FormError message={removeError} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" className="gym-press h-11 rounded-xl px-5" disabled={busy} onClick={() => setRemoving(null)}>
                Keep account
              </Button>
              <Button type="button" variant="destructive" className="gym-press h-11 rounded-xl px-5 font-semibold" disabled={busy} onClick={remove}>
                {busy ? <Spin /> : <Trash2 />} {busy ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </DialogBody>
        )}
      </Dialog>
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <BankForm account={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={list.reload} />}
      </Dialog>
    </>
  );
}

function BankForm({ account, onClose, onSaved }: { account: BankAccount | null; onClose: () => void; onSaved: () => void }) {
  const [bank, setBank] = React.useState<BankAccount["bank"]>(account?.bank ?? "cbe");
  const [name, setName] = React.useState(account?.account_name ?? "");
  const [number, setNumber] = React.useState(account?.account_number ?? "");
  const [audience, setAudience] = React.useState<BankAccount["audience"]>(account?.audience ?? "everyone");
  const [active, setActive] = React.useState(account?.is_active ?? true);
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    const body = { bank, account_name: name.trim(), account_number: number.trim(), is_active: active, audience };
    try {
      if (account) await api(`/bank-accounts/${account.id}/`, { method: "PATCH", body });
      else await api("/bank-accounts/", { method: "POST", body });
      toast.success("Bank account saved.");
      onSaved();
      onClose();
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      setError(fields.account_name || fields.account_number ? null : errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogBody icon={account ? Pencil : Plus} color="var(--money)" title={account ? "Edit bank account" : "Add bank account"} description="Choose whether members, freelance trainers or both are shown this account when they pay.">
      <form onSubmit={save} className="grid gap-4">
        <div role="radiogroup" aria-label="Bank" className="grid grid-cols-2 gap-2">
          {(Object.keys(BANKS) as BankAccount["bank"][]).map((key) => {
            const look = BANKS[key];
            const on = bank === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setBank(key)}
                style={tint(look.color)}
                className={cn(
                  "gym-press flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-2xl border px-2 py-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_16%,transparent)] text-[var(--tile)]" : "text-muted-foreground hover:bg-muted",
                )}
              >
                <look.icon className="size-5" />
                <span className="text-sm font-semibold">{look.label}</span>
                <span className="max-w-full truncate text-[11px] text-muted-foreground">{look.full}</span>
              </button>
            );
          })}
        </div>
        <FormRow label="Who pays into it" error={errors.audience}>
          <div role="radiogroup" aria-label="Who pays into this account" className="grid grid-cols-3 gap-2">
            {AUDIENCES.map((x) => (
              <button
                key={x.key}
                type="button"
                role="radio"
                aria-checked={audience === x.key}
                onClick={() => setAudience(x.key)}
                style={tint(x.color)}
                className={cn(
                  "gym-press flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-2xl border px-1.5 py-2.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  audience === x.key ? "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_16%,transparent)] text-[var(--tile)]" : "text-muted-foreground hover:bg-muted",
                )}
              >
                <x.icon className="size-4.5" />
                <span className="text-xs font-semibold">{x.label}</span>
              </button>
            ))}
          </div>
        </FormRow>
        <FormRow label="Account name" error={errors.account_name} htmlFor="ban">
          <Input id="ban" className="h-11 rounded-xl" value={name} onChange={(e) => setName(e.target.value)} required />
        </FormRow>
        <FormRow label={BANKS[bank].number} error={errors.account_number} htmlFor="bnum">
          <Input id="bnum" inputMode="numeric" className="h-14 rounded-xl font-mono text-2xl font-semibold tracking-wide md:text-2xl" value={number} onChange={(e) => setNumber(e.target.value)} required />
        </FormRow>
        <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-sm", active ? "border-success/50 bg-success/10" : "bg-muted/40")}>
          <Checkbox checked={active} onCheckedChange={(c) => setActive(c === true)} className="size-4.5 border-foreground/60" />
          <span>
            <span className="font-semibold">Shown to payers</span>
            <span className="block text-xs text-muted-foreground">Untick to keep the account but stop offering it.</span>
          </span>
        </label>
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label={account ? "Save changes" : "Add account"} />
      </form>
    </DialogBody>
  );
}
