"use client";

import * as React from "react";
import { DoorClosed, DoorOpen, Eye, Plus, Router, ScanLine, TriangleAlert, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClassTile } from "@/components/app/classes/tiles";
import { Devices } from "@/components/app/door/devices";
import { Identities } from "@/components/app/door/identities";
import { DoorLog } from "@/components/app/door/log";
import { deviceState, GREEN, MENU } from "@/components/app/door/shared";
import type { View } from "@/components/app/section-kit";
import { Divider, NoAccess } from "@/components/app/ui-bits";
import { useAll, useFetch } from "@/hooks/use-fetch";
import type { Page } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { isoDay } from "@/lib/format";
import type { DoorDevice, DoorEvent, DoorIdentity } from "@/lib/types";

const KINDS: (View & { key: "attendants" | "devices" })[] = [
  { key: "attendants", label: "Attendants", hint: "Have a door ID", icon: UsersRound, color: GREEN },
  { key: "devices", label: "Devices", hint: "Terminals", icon: Router, color: MENU },
];

/** The smaller cards inside each of the two. */
const PARTS: Record<"attendants" | "devices", View[]> = {
  attendants: [
    { key: "allowed", label: "Allowed in", hint: "Door opens", icon: DoorOpen, color: GREEN },
    { key: "denied", label: "Kept out", hint: "Stays shut", icon: DoorClosed, color: "var(--alert)" },
  ],
  devices: [
    { key: "log", label: "Door log", hint: "Scans today", icon: ScanLine, color: MENU },
    { key: "doors", label: "Doors", hint: "Terminals", icon: Router, color: MENU },
  ],
};

export default function DoorPage() {
  const { can } = useAuth();
  return can("door") ? <Door /> : <NoAccess />;
}

function Door() {
  const { can } = useAuth();
  const canCreate = can("door", "create");
  const canEdit = can("door", "edit");
  const canDelete = can("door", "delete");
  const [kind, setKind] = React.useState<"attendants" | "devices">("attendants");
  const [part, setPart] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [today] = React.useState(() => isoDay(new Date()));

  // Only the totals are needed here, so one page of each is enough.
  const everyone = useFetch<Page<DoorIdentity>>("/door/identities/");
  const allowed = useFetch<Page<DoorIdentity>>("/door/identities/", { allowed: "1" });
  const scans = useFetch<Page<DoorEvent>>("/door/events/", { from: today, to: today });
  const devices = useAll<DoorDevice>("/door/devices/");

  const online = devices.data?.filter((d) => deviceState(d) === "online").length;
  const inUse = devices.data?.filter((d) => d.is_active).length;
  const counts: Record<string, number | undefined> = {
    attendants: everyone.data?.count,
    allowed: allowed.data?.count,
    denied: everyone.data && allowed.data ? Math.max(0, everyone.data.count - allowed.data.count) : undefined,
    devices: devices.data?.length,
    log: scans.data?.count,
    doors: devices.data?.length,
  };

  // With no attendant card picked the list holds everyone; under Devices it is the doors unless the log is picked.
  const people: View = PARTS.attendants.find((p) => p.key === part) ?? { ...KINDS[0], key: "all" };
  const shownPart = kind === "devices" ? part || "doors" : part;

  return (
    <>
      <h1 className="sr-only">Door</h1>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        {KINDS.map((v) => (
          <ClassTile
            key={v.key}
            view={v.key === "devices" && online !== undefined ? { ...v, hint: `${online} online` } : v}
            count={counts[v.key]}
            on={kind === v.key}
            onPick={() => {
              setKind(v.key);
              setPart("");
            }}
            parts={PARTS[v.key].map((p) => ({
              view: p,
              count: counts[p.key],
              on: kind === v.key && shownPart === p.key,
              // A second click on the picked one goes back to the whole card.
              onPick: () => {
                setPart(kind === v.key && part === p.key ? "" : p.key);
                setKind(v.key);
              },
            }))}
          />
        ))}
      </div>

      <Divider />

      {Boolean(inUse) && online === 0 && (
        <p role="status" className="gym-fade-in mb-4 flex items-start gap-3 rounded-2xl border border-alert/40 bg-alert/10 px-4 py-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4.5 shrink-0 text-alert" />
          <span>
            <span className="font-semibold text-alert">No door bridge is connected.</span> The terminal keeps its last list, so new payments and blocks are not reaching the door. Check the computer that runs the bridge.
          </span>
        </p>
      )}

      {shownPart === "log" && kind === "devices" ? (
        <DoorLog view={{ ...PARTS.devices[0], color: GREEN }} />
      ) : kind === "devices" ? (
        <Devices
          view={KINDS[1]}
          action={
            canCreate ? (
              <Button className="gym-press h-11 rounded-xl px-5 font-semibold shadow-[0_14px_28px_-14px_var(--primary)]" onClick={() => setAdding(true)}>
                <Plus /> Add device
              </Button>
            ) : (
              !canEdit && (
                <span className="flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                  <Eye className="size-3.5" /> View only
                </span>
              )
            )
          }
          list={devices}
          adding={adding}
          setAdding={setAdding}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
        />
      ) : (
        <Identities view={{ ...people, color: GREEN }} />
      )}
    </>
  );
}
