"use client";

import * as React from "react";
import { addDays, format } from "date-fns";
import { CalendarDays, Pencil, Trash2, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { tint } from "@/components/app/chart-bits";
import { AssignTrainers } from "@/components/app/classes/assign-trainers";
import { DeleteSession } from "@/components/app/classes/delete-session";
import { Bookings, SessionForm } from "@/components/app/classes/session-dialogs";
import { sessionState } from "@/components/app/classes/shared";
import { DialogBody } from "@/components/app/section-kit";
import { Empty, ErrorBox, Loading } from "@/components/app/ui-bits";
import { useAll } from "@/hooks/use-fetch";
import { useAuth } from "@/lib/auth";
import { isoDay, timeOnly } from "@/lib/format";
import type { ClassSession, ClassTemplate } from "@/lib/types";

/** The coming classes of one template: who is booked, and changing or removing a single date. */
export function TemplateClasses({ template }: { template: ClassTemplate }) {
  const { can } = useAuth();
  const [range] = React.useState(() => ({ from: isoDay(new Date()), to: isoDay(addDays(new Date(), 56)) }));
  const list = useAll<ClassSession>("/class-sessions/", range);
  const [bookingsOf, setBookingsOf] = React.useState<number | null>(null);
  const [editing, setEditing] = React.useState<ClassSession | null>(null);
  const [doomed, setDoomed] = React.useState<ClassSession | null>(null);
  const canDelete = can("classes", "delete");
  // The manager changes a class; the reception only fills an empty trainer place.
  const manage = can("classes", "create");
  const [assigning, setAssigning] = React.useState<ClassSession | null>(null);

  const coming = (list.data ?? [])
    .filter((s) => s.template === template.id && new Date(s.ends_at).getTime() > Date.now())
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const booking = coming.find((s) => s.id === bookingsOf) ?? null;

  return (
    <DialogBody icon={CalendarDays} color="var(--primary)" title={template.name} description="Its classes over the next 8 weeks.">
      {list.error ? (
        <ErrorBox message={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Loading compact />
      ) : coming.length === 0 ? (
        <Empty title="No classes coming up" hint={manage ? "Edit the template to give it more weeks." : "Ask the manager to give the template more weeks."} />
      ) : (
        <ul className="grid gap-2.5">
          {coming.map((s) => {
            const now = sessionState(s);
            return (
              <li key={s.id} style={tint(now.key === "cancelled" ? "var(--alert)" : "var(--primary)")} className="flex items-center gap-3 rounded-2xl border border-[color-mix(in_oklab,var(--tile)_30%,transparent)] bg-[color-mix(in_oklab,var(--tile)_9%,transparent)] p-2.5">
                <span className="grid w-14 shrink-0 place-items-center rounded-xl bg-[linear-gradient(150deg,var(--tile),color-mix(in_oklab,var(--tile)_55%,#000))] py-1.5 text-white">
                  <span className="text-[10px] font-bold uppercase leading-none">{format(new Date(s.starts_at), "EEE")}</span>
                  <span className="font-display text-xl font-semibold leading-tight tabular-nums">{format(new Date(s.starts_at), "d")}</span>
                  <span className="text-[10px] font-bold uppercase leading-none">{format(new Date(s.starts_at), "MMM")}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold tabular-nums">
                    {timeOnly(s.starts_at)} – {timeOnly(s.ends_at)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {s.booked_count} of {s.capacity} booked · {now.label}
                  </span>
                </span>
                <Button variant="outline" size="sm" className="gym-press h-9 rounded-xl" aria-label={`Bookings on ${format(new Date(s.starts_at), "d MMMM")}`} onClick={() => setBookingsOf(s.id)}>
                  <Users /> <span className="max-sm:hidden">Bookings</span>
                </Button>
                {!manage && can("classes", "edit") && s.status === "scheduled" && !s.trainers.length && (
                  <Button size="sm" className="gym-press h-9 rounded-xl" aria-label={`Assign trainer on ${format(new Date(s.starts_at), "d MMMM")}`} onClick={() => setAssigning(s)}>
                    <UserPlus /> <span className="max-sm:hidden">Trainer</span>
                  </Button>
                )}
                {manage && can("classes", "edit") && s.status === "scheduled" && (
                  <Button variant="outline" size="icon" className="gym-press size-9 shrink-0 rounded-xl" aria-label={`Edit the class on ${format(new Date(s.starts_at), "d MMMM")}`} onClick={() => setEditing(s)}>
                    <Pencil />
                  </Button>
                )}
                {canDelete && (
                  <Button variant="outline" size="icon" className="gym-press size-9 shrink-0 rounded-xl border-alert/40 text-alert hover:bg-alert/10 hover:text-alert" aria-label={`Delete the class on ${format(new Date(s.starts_at), "d MMMM")}`} onClick={() => setDoomed(s)}>
                    <Trash2 />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={Boolean(booking)} onOpenChange={(o) => !o && setBookingsOf(null)}>
        {booking && <Bookings session={booking} manage={can("classes", "edit")} author={manage} onChanged={list.reload} />}
      </Dialog>
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <SessionForm session={editing} onClose={() => setEditing(null)} onSaved={list.reload} />}
      </Dialog>
      <Dialog open={Boolean(assigning)} onOpenChange={(o) => !o && setAssigning(null)}>
        {assigning && <AssignTrainers session={assigning} onClose={() => setAssigning(null)} onSaved={list.reload} />}
      </Dialog>
      <DeleteSession session={doomed} onClose={() => setDoomed(null)} onDeleted={list.reload} />
    </DialogBody>
  );
}
