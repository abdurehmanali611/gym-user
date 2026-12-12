"use client";

import { CalendarClock, GitMerge, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { tint } from "@/components/app/chart-bits";
import { Spin } from "@/components/app/loaders";
import { DialogBody, FormError } from "@/components/app/section-kit";
import { dateTime, timeOnly } from "@/lib/format";
import type { TrainerClash } from "@/lib/types";

/** A trainer would be in two places at once: merge them, move the one being saved, or back out. */
export function ClashAlert({ clash, name, days, busy, error, onMerge, onReschedule, onCancel }: { clash: TrainerClash | null; name: string; days: number; busy: boolean; error: string | null; onMerge: () => void; onReschedule: () => void; onCancel: () => void }) {
  return (
    <Dialog open={Boolean(clash)} onOpenChange={(o) => !o && onCancel()}>
      {clash && (
        <DialogBody icon={TriangleAlert} color="var(--orange)" title="Trainer already booked" description={`“${name}” overlaps ${clash.conflicts.length === 1 ? "a booking" : "bookings"} of the same trainer. A trainer leads one event or class at a time.`}>
          <ul className="grid max-h-[34dvh] gap-2 overflow-y-auto [scrollbar-width:none]">
            {clash.conflicts.map((c) => (
              <li key={c.id} style={tint("var(--orange)")} className="gym-row rounded-2xl px-4 py-3">
                <p className="break-words font-semibold">{c.name}</p>
                <p className="text-sm tabular-nums">
                  {dateTime(c.starts_at)} to {timeOnly(c.ends_at)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {c.trainers.join(", ")}
                  {c.room ? ` · ${c.room}` : ""} · {c.booked_count} booked
                </p>
              </li>
            ))}
          </ul>
          <FormError message={error} />
          <div className="grid gap-2">
            <Button type="button" className="gym-press h-auto min-h-12 justify-start gap-3 whitespace-normal rounded-xl px-4 py-2.5 text-left" disabled={busy} onClick={onMerge}>
              {busy ? <Spin /> : <GitMerge />}
              <span>
                <span className="block font-semibold">Merge them</span>
                <span className="block text-xs font-normal opacity-80">On each clashing day, one class covering both times, with all their trainers and bookings.</span>
              </span>
            </Button>
            <Button type="button" variant="outline" className="gym-press h-auto min-h-12 justify-start gap-3 whitespace-normal rounded-xl px-4 py-2.5 text-left" disabled={busy} onClick={onReschedule}>
              <CalendarClock />
              <span>
                <span className="block font-semibold">Reschedule this one</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {clash.next_free ? (days > 1 ? `Free on every date: ${timeOnly(clash.next_free.starts_at)} to ${timeOnly(clash.next_free.ends_at)}` : `Next free: ${dateTime(clash.next_free.starts_at)} to ${timeOnly(clash.next_free.ends_at)}`) : "No later time that day is free on every date; choose another yourself."}
                </span>
              </span>
            </Button>
            <Button type="button" variant="ghost" className="gym-press h-11 rounded-xl" disabled={busy} onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </DialogBody>
      )}
    </Dialog>
  );
}
