"use client";

import * as React from "react";
import { Check, Eye, EyeOff, KeyRound, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spin } from "@/components/app/loaders";
import { api, errMsg } from "@/lib/api";
import { fieldErrors } from "@/lib/errors";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const LEVELS = [
  { label: "Too weak", color: "bg-alert", text: "text-alert" },
  { label: "Weak", color: "bg-alert", text: "text-alert" },
  { label: "Fair", color: "bg-money", text: "text-money" },
  { label: "Good", color: "bg-info", text: "text-info" },
  { label: "Strong", color: "bg-success", text: "text-success" },
];

/** A hint only; the server has the final say on what it accepts. */
function strength(p: string) {
  if (!p) return 0;
  let score = p.length >= 8 ? 1 : 0;
  if (p.length >= 12) score++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++;
  if (/\d/.test(p) && /[^\w]/.test(p)) score++;
  return p.length < 8 ? 0 : score;
}

function PasswordInput({ id, label, value, onChange, show, onToggle, error, autoComplete }: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
  error?: string;
  autoComplete: string;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} type={show ? "text" : "password"} className="h-11 rounded-xl px-3.5 pr-11" value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} aria-invalid={error ? true : undefined} required />
        <button
          type="button"
          onClick={onToggle}
          aria-label={show ? "Hide passwords" : "Show passwords"}
          aria-pressed={show}
          className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        {/* Mounted only while open, so every opening starts with empty fields. */}
        {open && <Form onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Form({ onDone }: { onDone: () => void }) {
  const { reload } = useAuth();
  const [oldPw, setOld] = React.useState("");
  const [newPw, setNew] = React.useState("");
  const [again, setAgain] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const score = strength(newPw);
  const level = LEVELS[score];
  const rules = [
    { ok: newPw.length >= 8, text: "At least 8 characters" },
    { ok: Boolean(newPw) && newPw !== oldPw, text: "Different from the current one" },
    { ok: Boolean(again) && again === newPw, text: "Both new passwords match" },
  ];
  const ready = oldPw.length > 0 && rules.every((r) => r.ok);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      await api("/auth/change-password/", { method: "POST", body: { old_password: oldPw, new_password: newPw } });
      await reload();
      toast.success("Password changed.");
      onDone();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  const toggle = () => setShow((s) => !s);
  return (
    <form onSubmit={submit}>
      <DialogHeader className="flex-row items-center gap-3.5 border-b bg-linear-to-r from-info/15 via-primary/8 to-transparent px-6 py-5 text-left">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-info/18 text-info ring-1 ring-info/35">
          <KeyRound className="size-5" />
        </span>
        <div>
          <DialogTitle className="font-display text-2xl font-semibold uppercase tracking-wide">Change password</DialogTitle>
          <DialogDescription>Keep your staff account safe.</DialogDescription>
        </div>
      </DialogHeader>

      <div className="grid gap-4 px-6 py-5">
        <PasswordInput id="cp-old" label="Current password" value={oldPw} onChange={setOld} show={show} onToggle={toggle} error={errors.old_password} autoComplete="current-password" />
        <PasswordInput id="cp-new" label="New password" value={newPw} onChange={setNew} show={show} onToggle={toggle} error={errors.new_password} autoComplete="new-password" />
        <div aria-live="polite">
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((i) => (
              <span key={i} className={cn("h-1.5 rounded-full transition-colors", newPw && (score >= i || (score === 0 && i === 1)) ? level.color : "bg-muted")} />
            ))}
          </div>
          <p className={cn("mt-1 text-xs font-semibold", newPw ? level.text : "text-muted-foreground")}>{newPw ? level.label : "Password strength"}</p>
        </div>
        <PasswordInput id="cp-again" label="Repeat new password" value={again} onChange={setAgain} show={show} onToggle={toggle} autoComplete="new-password" />
        <ul className="grid gap-1.5 rounded-xl border bg-muted/40 p-3">
          {rules.map((r) => (
            <li key={r.text} className={cn("flex items-center gap-2 text-xs", r.ok ? "text-success" : "text-muted-foreground")}>
              {r.ok ? <Check className="size-3.5" /> : <X className="size-3.5 opacity-60" />} {r.text}
            </li>
          ))}
        </ul>
        {error && !errors.old_password && !errors.new_password && (
          <p role="alert" className="rounded-xl bg-alert/10 px-3 py-2 text-sm text-alert">
            {error}
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t bg-muted/30 px-6 py-4">
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-xl border-alert/35 bg-alert/8 px-5 font-semibold text-alert shadow-xs transition hover:-translate-y-0.5 hover:border-alert/60 hover:bg-alert/16 hover:text-alert motion-reduce:transform-none dark:border-alert/35 dark:bg-alert/10 dark:hover:bg-alert/18"
          onClick={onDone}
        >
          <X /> Cancel
        </Button>
        <Button type="submit" className="h-10 rounded-xl px-5" disabled={busy || !ready}>
          {busy ? <Spin /> : <ShieldCheck />} {busy ? "Saving…" : "Update password"}
        </Button>
      </div>
    </form>
  );
}
