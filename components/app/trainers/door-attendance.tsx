"use client";

import * as React from "react";
import { eachDayOfInterval, format, parseISO, subDays } from "date-fns";
import { DoorClosed, DoorOpen, Fingerprint } from "lucide-react";
import { reasonLabel } from "@/components/app/door/shared";
import { Hollow, Ring, Timeline } from "@/components/app/trainers/showcase";
import { ErrorBox, Loading } from "@/components/app/ui-bits";
import { useAll } from "@/hooks/use-fetch";
import { dateTime, isoDay } from "@/lib/format";
import type { DoorEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

export const ATTENDANCE_DAYS = 30;

/** One person's visits over the last month, as the door recorded them: a ring, a calendar and the latest scans. */
export function DoorAttendance({ machineId, noId }: { machineId: number | null | undefined; noId: string }) {
  const [now] = React.useState(() => new Date());
  const from = subDays(now, ATTENDANCE_DAYS - 1);
  const scans = useAll<DoorEvent>(machineId ? "/door/events/" : null, { machine_id: machineId ?? "", from: isoDay(from), to: isoDay(now) });

  if (!machineId) return <Hollow icon={Fingerprint} title="Not on the door yet" hint={noId} />;
  if (scans.error) return <ErrorBox message={scans.error} onRetry={scans.reload} />;
  if (!scans.data) return <Loading compact />;

  const visits = scans.data;
  const letIn = visits.filter((e) => e.result === "allow");
  const came = new Set(letIn.map((e) => isoDay(parseISO(e.occurred_at))));
  const calendar = eachDayOfInterval({ start: from, end: now });

  return (
    <>
      <div className="grid items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)]">
        <Ring value={Math.round((came.size / ATTENDANCE_DAYS) * 100)} center={came.size} label={`of ${ATTENDANCE_DAYS} days`} note={`${letIn.length} let in · ${visits.length - letIn.length} refused`} size="size-40" />
        <ul aria-label={`Last ${ATTENDANCE_DAYS} days`} className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
          {calendar.map((d) => {
            const here = came.has(isoDay(d));
            return (
              <li key={isoDay(d)} title={`${format(d, "d MMM")}: ${here ? "came in" : "no visit"}`} className={cn("grid aspect-square place-items-center rounded-xl text-xs font-bold tabular-nums", here ? "bg-[linear-gradient(150deg,var(--tile),color-mix(in_oklab,var(--tile)_60%,#000))] text-white shadow-[0_8px_16px_-8px_var(--tile)]" : "bg-[color-mix(in_oklab,var(--tile)_9%,transparent)] text-muted-foreground")}>
                {format(d, "d")}
              </li>
            );
          })}
        </ul>
      </div>
      {visits.length > 0 && (
        <div className="mt-6 max-h-72 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <Timeline
            items={visits.slice(0, 12).map((e) => {
              const ok = e.result === "allow";
              return { key: e.id, icon: ok ? DoorOpen : DoorClosed, color: ok ? undefined : "var(--alert)", title: ok ? "Let in" : reasonLabel(e.reason) || "Refused", end: dateTime(e.occurred_at) };
            })}
          />
        </div>
      )}
    </>
  );
}
