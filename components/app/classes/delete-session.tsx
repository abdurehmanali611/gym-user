"use client";

import * as React from "react";
import { CalendarRange, CalendarX2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Spin } from "@/components/app/loaders";
import { DialogBody, FormError } from "@/components/app/section-kit";
import { api, errMsg } from "@/lib/api";
import { date, dateTime, timeOnly } from "@/lib/format";
import type { ClassSession } from "@/lib/types";
import { kindOf } from "@/components/app/classes/shared";

/** Confirm deleting a class: one day of it, or every day still to come. */
export function DeleteSession({ session, onClose, onDeleted }: { session: ClassSession | null; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function remove(whole: boolean) {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/class-sessions/${session.id}/${whole ? "?scope=run" : ""}`, { method: "DELETE" });
      toast.success(whole ? `All ${noun} days deleted.` : `${noun === "class" ? "Class" : "Event"} deleted.`);
      onDeleted();
      onClose();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const noun = session ? kindOf(session) : "event";
  const run = session?.run && session.run.days > 1 ? session.run : null;

  return (
    <Dialog
      open={Boolean(session)}
      onOpenChange={(o) => {
        if (o || busy) return;
        setError(null);
        onClose();
      }}
    >
      {session && (
        <DialogBody icon={Trash2} color="var(--alert)" title={`Delete ${noun}`} description="This cannot be undone. Bookings and attendance of what you delete go too, and members booked on a coming day are told.">
          <p className="break-words rounded-2xl border border-alert/30 bg-alert/10 px-4 py-3 font-semibold">
            {session.name}
            <span className="block text-xs font-normal tabular-nums text-muted-foreground">
              {dateTime(session.starts_at)} to {timeOnly(session.ends_at)}
              {run && ` · daily, ${date(run.from)} to ${date(run.to)}`}
            </span>
          </p>
          {run && <p className="text-sm text-muted-foreground">Delete only this day, or this day and every coming one. Days already held are kept.</p>}
          <FormError message={error} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="gym-press h-11 rounded-xl px-5"
              disabled={busy}
              onClick={() => {
                setError(null);
                onClose();
              }}
            >
              Cancel
            </Button>
            {run && (
              <Button type="button" variant="outline" className="gym-press h-11 rounded-xl border-alert/40 px-4 font-semibold text-alert hover:bg-alert/10 hover:text-alert" disabled={busy} onClick={() => remove(false)}>
                <CalendarX2 /> This day only
              </Button>
            )}
            <Button type="button" variant="destructive" className="gym-press h-11 rounded-xl px-4 font-semibold" disabled={busy} onClick={() => remove(Boolean(run))}>
              {busy ? <Spin /> : run ? <CalendarRange /> : <Trash2 />} {busy ? "Deleting…" : run ? "All coming days" : "Delete"}
            </Button>
          </div>
        </DialogBody>
      )}
    </Dialog>
  );
}
