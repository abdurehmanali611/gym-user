"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { FormRow } from "@/components/app/ui-bits";
import { DialogBody, FormButtons, FormError } from "@/components/app/section-kit";
import { kindOf, useTrainers } from "@/components/app/classes/shared";
import { TrainersPicker } from "@/components/app/classes/trainer-picker";
import { useAuth } from "@/lib/auth";
import { api, errMsg } from "@/lib/api";
import { dateTime, timeOnly } from "@/lib/format";
import type { ClassSession } from "@/lib/types";

/** Puts trainers on a class the manager left open, on every day of it still to come. */
export function AssignTrainers({ session, onClose, onSaved }: { session: ClassSession; onClose: () => void; onSaved: () => void }) {
  const { can } = useAuth();
  const trainers = useTrainers(can("members"));
  const [people, setPeople] = React.useState<number[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const days = session.run && session.run.days > 1 ? session.run.days : 1;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!people.length) return setError("Choose at least one trainer.");
    setBusy(true);
    try {
      await api(`/class-sessions/${session.id}/assign-trainers/`, { method: "POST", body: { trainers: people } });
      toast.success(days > 1 ? `Trainers assigned to the whole ${kindOf(session)}.` : "Trainers assigned.");
      onSaved();
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogBody icon={UserPlus} color="var(--primary)" title="Assign trainers" description={`${session.name} · ${dateTime(session.starts_at)} to ${timeOnly(session.ends_at)}${days > 1 ? `. Applies to every day still to come (${days} days).` : ""}`}>
      <form onSubmit={save} className="grid gap-4">
        <FormRow label="Trainers" htmlFor="as-trainer" hint="Pick one or several. A trainer already teaching at that time cannot be chosen." required>
          <TrainersPicker id="as-trainer" trainers={trainers} current={null} value={people} onChange={setPeople} />
        </FormRow>
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label="Assign" busyLabel="Assigning…" />
      </form>
    </DialogBody>
  );
}
