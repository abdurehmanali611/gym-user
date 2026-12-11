"use client";

import * as React from "react";
import { CalendarDays, CircleCheck, CircleX, ScanLine } from "lucide-react";
import { tint } from "@/components/app/chart-bits";
import { Filter, FILTER_BAR, GREEN, personLook, reasonLabel } from "@/components/app/door/shared";
import { Combobox, DatePicker } from "@/components/app/pickers";
import { Section, type View } from "@/components/app/section-kit";
import { Empty, ErrorBox, Loading, Pager } from "@/components/app/ui-bits";
import { useList } from "@/hooks/use-fetch";
import { date, isoDay, timeOnly } from "@/lib/format";
import type { DoorEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

const RESULTS = [
  { value: "", label: "All results" },
  { value: "allow", label: "Let in" },
  { value: "deny", label: "Refused" },
];

/** What happened at the door, newest first. */
export function DoorLog({ view }: { view: View }) {
  const [result, setResult] = React.useState("");
  const [from, setFrom] = React.useState(() => isoDay(new Date()));
  const [to, setTo] = React.useState(() => isoDay(new Date()));
  const list = useList<DoorEvent>("/door/events/", { result, from, to });

  const days: [string, DoorEvent[]][] = [];
  for (const e of list.rows) {
    const day = isoDay(new Date(e.occurred_at));
    const last = days[days.length - 1];
    if (last?.[0] === day) last[1].push(e);
    else days.push([day, [e]]);
  }

  return (
    <Section
      view={view}
      subtitle={list.loading && !list.data ? "Fetching scans…" : `${list.count} ${list.count === 1 ? "scan" : "scans"} · ${from === to ? date(from) : `${date(from)} to ${date(to)}`}`}
    >
      <div className={cn(FILTER_BAR, "sm:grid-cols-2 lg:grid-cols-3")}>
        <Filter icon={CalendarDays} label="From">
          <DatePicker label="From" className="h-10 w-full" value={from} onChange={(d) => { setFrom(d); if (d > to) setTo(d); }} />
        </Filter>
        <Filter icon={CalendarDays} label="To">
          <DatePicker label="To" className="h-10 w-full" value={to} onChange={(d) => { setTo(d); if (d < from) setFrom(d); }} />
        </Filter>
        <Filter icon={ScanLine} label="Result" className="sm:max-lg:col-span-2">
          <Combobox label="Result" className="h-10 w-full" value={result} onChange={setResult} options={RESULTS} searchPlaceholder="Search results…" />
        </Filter>
      </div>
      {list.error ? (
        <ErrorBox message={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Loading />
      ) : list.rows.length === 0 ? (
        <Empty title="No scans" hint="Nothing was reported for these dates. Scans arrive from the door bridge; pick an earlier From date to look back." />
      ) : (
        <>
          <div className={cn("gym-fade-in grid gap-4", list.loading && "opacity-60")}>
            {days.map(([day, events]) => (
              <div key={day}>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  {day === isoDay(new Date()) ? "Today · " : ""}
                  {date(day)}
                </h3>
                <ul className="grid gap-3 md:grid-cols-2">
                  {events.map((e) => (
                    <Scan key={e.id} event={e} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <Pager page={list.page} pages={list.pages} setPage={list.setPage} count={list.count} />
        </>
      )}
    </Section>
  );
}

function Scan({ event: e }: { event: DoorEvent }) {
  const ok = e.result === "allow";
  const Mark = ok ? CircleCheck : CircleX;
  const how = reasonLabel(e.reason);
  return (
    <li
      style={tint(ok ? GREEN : "var(--alert)")}
      className="gym-lift relative flex min-w-0 items-center gap-3 overflow-hidden rounded-2xl border border-[color-mix(in_oklab,var(--tile)_35%,transparent)] bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_16%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--page,#e879f9)_20%,var(--card)))] p-3 pl-4"
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-[var(--tile)]" />
      <span className="gym-dot grid size-10 shrink-0 place-items-center rounded-2xl">
        <Mark className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold uppercase leading-tight">{e.display_name || "Unknown person"}</p>
        <p className="truncate text-xs text-muted-foreground">
          ID {e.machine_id} · {personLook(e.person_type).label}
        </p>
      </div>
      <div className="min-w-0 max-w-[45%] shrink-0 text-right">
        <p className="font-display text-xl font-semibold leading-none tabular-nums">{timeOnly(e.occurred_at)}</p>
        <p className="mt-1 truncate text-xs font-semibold text-[var(--tile)]">
          {ok ? "Let in" : "Refused"}
          {how ? ` · ${how.toLowerCase()}` : ""}
        </p>
      </div>
    </li>
  );
}
