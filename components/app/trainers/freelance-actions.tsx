"use client";

import * as React from "react";
import { Snowflake, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { tint } from "@/components/app/chart-bits";
import { Spin } from "@/components/app/loaders";
import { FormError, PersonAvatar } from "@/components/app/section-kit";
import { api, errMsg } from "@/lib/api";
import type { Freelancer } from "@/lib/types";

export type Ending = "freeze" | "delete";

const LOOK = {
  freeze: {
    icon: Snowflake,
    color: "var(--info)",
    title: "Freeze trainer?",
    text: "For someone away for a while. The door refuses them and their clients and no new payments are asked until you reactivate them. Paid days are not carried over.",
    label: "Freeze trainer",
    busy: "Freezing…",
    done: "Trainer frozen.",
  },
  delete: {
    icon: Trash2,
    color: "var(--alert)",
    title: "Delete trainer?",
    text: "They and their clients leave your lists for good, the door refuses them all, and unpaid requests are removed. Payments already approved stay in your reports. This cannot be undone.",
    label: "Delete trainer",
    busy: "Deleting…",
    done: "Trainer deleted.",
  },
};

/** Asks before a freelance trainer is frozen or deleted. Open while `ask` holds one. */
export function TrainerEnding({ ask, onClose, onDone }: { ask: { trainer: Freelancer; kind: Ending } | null; onClose: () => void; onDone: () => void }) {
  return (
    <AlertDialog open={Boolean(ask)} onOpenChange={(o) => !o && onClose()}>
      {ask && <Question key={`${ask.kind}-${ask.trainer.id}`} {...ask} onClose={onClose} onDone={onDone} />}
    </AlertDialog>
  );
}

function Question({ trainer, kind, onClose, onDone }: { trainer: Freelancer; kind: Ending; onClose: () => void; onDone: () => void }) {
  const look = LOOK[kind];
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      if (kind === "delete") await api(`/freelancers/${trainer.id}/`, { method: "DELETE" });
      else await api(`/freelancers/${trainer.id}/`, { method: "PATCH", body: { status: "inactive" } });
      toast.success(look.done);
      onDone();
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
          <span className="gym-tile-icon grid size-9 shrink-0 place-items-center rounded-xl" style={tint(look.color)}>
            <look.icon className="size-4.5" />
          </span>
          {look.title}
        </AlertDialogTitle>
        <AlertDialogDescription className="text-left">{look.text}</AlertDialogDescription>
      </AlertDialogHeader>
      <div className="gym-row flex items-center gap-3 rounded-2xl p-3" style={tint(look.color)}>
        <PersonAvatar name={trainer.full_name} className="size-10" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{trainer.full_name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {trainer.phone} · {trainer.client_count} {trainer.client_count === 1 ? "client" : "clients"}
          </span>
        </span>
      </div>
      <FormError message={error} />
      <div className="flex flex-wrap justify-end gap-2">
        <AlertDialogCancel className="gym-press h-10 rounded-xl px-4">Cancel</AlertDialogCancel>
        <Button type="button" variant={kind === "delete" ? "destructive" : "default"} className="gym-press h-10 rounded-xl px-4 font-semibold" disabled={busy} onClick={go}>
          {busy ? <Spin /> : <look.icon />} {busy ? look.busy : look.label}
        </Button>
      </div>
    </AlertDialogContent>
  );
}
