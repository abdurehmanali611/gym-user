"use client";

import * as React from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { tint } from "@/components/app/chart-bits";
import { Spin } from "@/components/app/loaders";
import { toE164 } from "@/components/app/phone-field";
import { FormError, PersonAvatar } from "@/components/app/section-kit";
import { useDraft, WalkInFields } from "@/components/app/walkins/walkin-fields";
import { api, errMsg } from "@/lib/api";
import { dateTime, money } from "@/lib/format";
import type { WalkIn } from "@/lib/types";

/** Corrects a pass that is still valid. Open while `walk` holds one; its 24 hours do not move. */
export function EditWalkIn({ walk, amounts, onClose, onSaved }: { walk: WalkIn | null; amounts: number[]; onClose: () => void; onSaved: (w: WalkIn) => void }) {
  return (
    <Dialog open={Boolean(walk)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        {walk && <EditForm key={walk.id} walk={walk} amounts={amounts} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function EditForm({ walk, amounts, onClose, onSaved }: { walk: WalkIn; amounts: number[]; onClose: () => void; onSaved: (w: WalkIn) => void }) {
  const [start] = React.useState(() => ({
    full_name: walk.full_name ?? "",
    phone: toE164(walk.phone ?? ""),
    amount: String(Number(walk.amount)),
    method: walk.method as string,
    reference: walk.reference ?? "",
    plan: "",
  }));
  const draft = useDraft(start);
  const { form } = draft;
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // An old number nobody touched is left exactly as it was stored.
    const moved = form.phone !== start.phone;
    if (!draft.check(moved)) return;
    setBusy(true);
    try {
      const saved = await api<WalkIn>(`/walk-ins/${walk.id}/`, {
        method: "PATCH",
        body: {
          full_name: form.full_name.trim(),
          phone: moved ? form.phone : undefined,
          amount: form.amount,
          method: form.method,
          reference: form.method === "cash" ? null : form.reference.trim(),
        },
      });
      toast.success("Walk-in updated.");
      onSaved(saved);
      onClose();
    } catch (err) {
      draft.refuse(err);
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-col">
      <DialogHeader style={tint("var(--info)")} className="border-b bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_22%,transparent),transparent_75%)] p-5 pr-12 text-left">
        <DialogTitle className="flex items-center gap-3 text-xl font-semibold uppercase">
          <span className="gym-tile-icon grid size-10 shrink-0 place-items-center rounded-xl">
            <Pencil className="size-5" />
          </span>
          Edit walk-in
        </DialogTitle>
        <DialogDescription>
          Recorded {dateTime(walk.valid_from)}. The pass still ends {dateTime(walk.valid_until)}.
        </DialogDescription>
      </DialogHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 [scrollbar-width:none] *:shrink-0 sm:p-5">
        <WalkInFields ids="ew" draft={draft} amounts={amounts} />
      </div>
      <div className="grid gap-3 border-t bg-muted/30 p-4">
        <FormError message={error} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="gym-press h-10 rounded-xl px-4" onClick={onClose}>
            <X /> Cancel
          </Button>
          <Button type="submit" className="gym-press h-10 rounded-xl px-5 font-semibold" disabled={busy}>
            {busy ? <Spin /> : <Check />} {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Asks before a pass is deleted. Open while `walk` holds one. */
export function DeleteWalkIn({ walk, onClose, onDeleted }: { walk: WalkIn | null; onClose: () => void; onDeleted: (w: WalkIn) => void }) {
  return (
    <AlertDialog open={Boolean(walk)} onOpenChange={(o) => !o && onClose()}>
      {walk && <Question key={walk.id} walk={walk} onClose={onClose} onDeleted={onDeleted} />}
    </AlertDialog>
  );
}

function Question({ walk, onClose, onDeleted }: { walk: WalkIn; onClose: () => void; onDeleted: (w: WalkIn) => void }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const name = walk.full_name || "Walk-in";

  async function go() {
    setBusy(true);
    setError(null);
    try {
      await api(`/walk-ins/${walk.id}/`, { method: "DELETE" });
      toast.success("Walk-in deleted.");
      onDeleted(walk);
      onClose();
    } catch (e) {
      setError(errMsg(e));
      setBusy(false);
    }
  }

  return (
    <AlertDialogContent className="rounded-3xl data-[size=default]:sm:max-w-md">
      <AlertDialogHeader>
        <AlertDialogTitle className="flex items-center gap-2.5 text-xl font-semibold uppercase">
          <span className="gym-tile-icon grid size-9 shrink-0 place-items-center rounded-xl" style={tint("var(--alert)")}>
            <Trash2 className="size-4.5" />
          </span>
          Delete walk-in?
        </AlertDialogTitle>
        <AlertDialogDescription className="text-left">The pass ends now and its payment is taken out of your takings and reports. The audit log keeps a note of it. This cannot be undone.</AlertDialogDescription>
      </AlertDialogHeader>
      <div className="gym-row flex items-center gap-3 rounded-2xl p-3" style={tint("var(--alert)")}>
        <PersonAvatar name={name} className="size-10" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {money(walk.amount)} · {dateTime(walk.valid_from)}
          </span>
        </span>
      </div>
      <FormError message={error} />
      <div className="flex flex-wrap justify-end gap-2">
        <AlertDialogCancel className="gym-press h-10 rounded-xl px-4">Cancel</AlertDialogCancel>
        <Button type="button" variant="destructive" className="gym-press h-10 rounded-xl px-4 font-semibold" disabled={busy} onClick={go}>
          {busy ? <Spin /> : <Trash2 />} {busy ? "Deleting…" : "Delete walk-in"}
        </Button>
      </div>
    </AlertDialogContent>
  );
}
