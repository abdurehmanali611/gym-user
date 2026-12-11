"use client";

import * as React from "react";
import { Trash2, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { tint } from "@/components/app/chart-bits";
import { Spin } from "@/components/app/loaders";
import { FormError, PersonAvatar } from "@/components/app/section-kit";
import { api, errMsg } from "@/lib/api";
import type { Member } from "@/lib/types";

export type Ending = "deactivate" | "delete";

const LOOK = {
  deactivate: {
    icon: UserMinus,
    color: "var(--orange)",
    title: "Deactivate member?",
    text: "They stay on your list as inactive: no payments are asked and the door refuses them. You can reactivate them at any time.",
    label: "Deactivate",
    busy: "Deactivating…",
    done: "Member deactivated.",
  },
  delete: {
    icon: Trash2,
    color: "var(--alert)",
    title: "Delete member?",
    text: "They are removed from your list for good, the door refuses them, and their app login and unpaid requests are removed. Payments already approved stay in your reports. This cannot be undone.",
    label: "Delete member",
    busy: "Deleting…",
    done: "Member deleted.",
  },
};

/** Asks before a member is deactivated or deleted. Open while `ask` holds one. */
export function MemberEnding({ ask, onClose, onDone }: { ask: { member: Member; kind: Ending } | null; onClose: () => void; onDone: (kind: Ending) => void }) {
  return (
    <AlertDialog open={Boolean(ask)} onOpenChange={(o) => !o && onClose()}>
      {ask && <Question key={`${ask.kind}-${ask.member.id}`} {...ask} onClose={onClose} onDone={onDone} />}
    </AlertDialog>
  );
}

function Question({ member, kind, onClose, onDone }: { member: Member; kind: Ending; onClose: () => void; onDone: (kind: Ending) => void }) {
  const look = LOOK[kind];
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      if (kind === "delete") await api(`/members/${member.id}/`, { method: "DELETE" });
      else await api(`/members/${member.id}/`, { method: "PATCH", body: { status: "inactive" } });
      toast.success(look.done);
      onDone(kind);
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
        <PersonAvatar name={member.full_name} className="size-10" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{member.full_name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {member.phone} · ID #{member.machine_id}
          </span>
        </span>
      </div>
      <FormError message={error} />
      <div className="flex flex-wrap justify-end gap-2">
        <AlertDialogCancel className="gym-press h-10 rounded-xl px-4">Cancel</AlertDialogCancel>
        <Button type="button" variant="destructive" className="gym-press h-10 rounded-xl px-4 font-semibold" disabled={busy} onClick={go}>
          {busy ? <Spin /> : <look.icon />} {busy ? look.busy : look.label}
        </Button>
      </div>
    </AlertDialogContent>
  );
}
