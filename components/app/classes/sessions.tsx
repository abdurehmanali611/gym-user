"use client";

import * as React from "react";
import { addDays, format, parseISO } from "date-fns";
import { CalendarCheck, CalendarClock, Clock, Dumbbell, History, Hourglass, ListFilter, MapPin, Pencil, Repeat, Search, Trash2, UserPlus, UserRound, Users, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tint } from "@/components/app/chart-bits";
import { Empty, ErrorBox, Loading } from "@/components/app/ui-bits";
import { Combobox, DatePicker } from "@/components/app/pickers";
import { SearchBox, Section, type View } from "@/components/app/section-kit";
import { sessionState } from "@/components/app/classes/shared";
import type { FetchState } from "@/hooks/use-fetch";
import { isoDay, timeOnly } from "@/lib/format";
import type { ClassSession } from "@/lib/types";
import { cn } from "@/lib/utils";

export type Range = { from: string; to: string };

/** Which classes are listed: the ones still to come, the ones already over, or both. */
export type When = "upcoming" | "past" | "all";

export const WHEN_OPTIONS = [
  { value: "upcoming", label: "Upcoming", hint: "Not finished yet" },
  { value: "past", label: "Past", hint: "Already finished" },
  { value: "all", label: "All", hint: "Upcoming and past" },
];

/** The dates that suit each choice: two weeks ahead, the last month, or both. */
export function rangeFor(when: When): Range {
  const today = new Date();
  if (when === "upcoming") return { from: isoDay(today), to: isoDay(addDays(today, 14)) };
  if (when === "past") return { from: isoDay(addDays(today, -30)), to: isoDay(today) };
  return { from: isoDay(addDays(today, -30)), to: isoDay(addDays(today, 14)) };
}

export const isOver = (s: ClassSession) => new Date(s.ends_at).getTime() <= Date.now();

/** Today and the two weeks after it. */
export function defaultRange(): Range {
  const today = new Date();
  return { from: isoDay(today), to: isoDay(addDays(today, 14)) };
}

/** The sessions of the chosen dates, two to a row, in the order they happen. */
export function Sessions({
  view,
  action,
  state,
  rows,
  range,
  setRange,
  when,
  setWhen,
  manage,
  canEdit,
  onBookings,
  onEdit,
  onAssign,
  onDelete,
}: {
  view: View;
  /** The panel's main button, at the top right. */
  action?: React.ReactNode;
  state: FetchState<ClassSession[]>;
  rows: ClassSession[];
  range: Range;
  setRange: (r: Range) => void;
  when: When;
  setWhen: (w: When) => void;
  manage: boolean;
  canEdit: boolean;
  onBookings: (s: ClassSession) => void;
  onEdit: (s: ClassSession) => void;
  /** The reception puts trainers on a class that has none. */
  onAssign: (s: ClassSession) => void;
  /** Absent when this account may not delete classes. */
  onDelete?: (s: ClassSession) => void;
}) {
  const [q, setQ] = React.useState("");
  const term = q.trim().toLowerCase();
  const shown = rows
    .filter((s) => !term || [s.name, s.trainer_name ?? "", s.room].some((v) => v.toLowerCase().includes(term)))
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  // What is still to come runs forward in time; what is over runs back from the latest.
  const coming = shown.filter((s) => !isOver(s));
  const over = shown.filter(isOver).reverse();

  return (
    <Section
      view={view}
      title={view.key === "all" ? "Sessions" : view.label}
      subtitle={!state.data ? "Fetching sessions…" : `${shown.length} ${shown.length === 1 ? "session" : "sessions"}${term ? ` matching “${q.trim()}”` : ""}`}
      tools={action}
    >
      <div className="mb-5 grid grid-cols-2 gap-3 rounded-2xl border border-primary/20 bg-[linear-gradient(110deg,color-mix(in_oklab,var(--primary)_10%,transparent),color-mix(in_oklab,var(--page,var(--indigo))_10%,transparent))] p-3 sm:p-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Filter icon={Search} label="Search" className="col-span-2 xl:col-span-1 [&>div]:w-full sm:[&>div]:w-full">
          <SearchBox label="Search sessions" placeholder="Class, trainer or room" value={q} onChange={setQ} />
        </Filter>
        <Filter icon={ListFilter} label="Show" className="col-span-2 xl:col-span-1">
          <Combobox label="Show classes" className="h-10 w-full" value={when} onChange={(v) => setWhen(v as When)} options={WHEN_OPTIONS} searchPlaceholder="Search…" />
        </Filter>
        {/* Picking a day past the other end drags that end along, so the range is never backwards. */}
        <Filter icon={CalendarClock} label="From">
          <DatePicker label="From date" className="h-10 w-full" value={range.from} onChange={(from) => setRange({ from, to: range.to < from ? from : range.to })} />
        </Filter>
        <Filter icon={CalendarCheck} label="To">
          <DatePicker label="To date" className="h-10 w-full" value={range.to} onChange={(to) => setRange({ to, from: range.from > to ? to : range.from })} />
        </Filter>
      </div>
      {state.error ? (
        <ErrorBox message={state.error} onRetry={state.reload} />
      ) : !state.data ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Empty
          title={term || view.key !== "all" ? "No session matches" : "No sessions in these dates"}
          hint={term ? "Try a different class, trainer or room." : view.key !== "all" ? "Pick another filter or widen the dates." : manage ? "Create a class. Weekly classes are under Templates." : "Try widening the dates. Weekly classes are under Templates."}
        />
      ) : (
        <div className={cn("gym-fade-in space-y-6 transition-opacity", state.loading && "opacity-60")}>
          {[
            { key: "coming", title: "Upcoming", note: "Still to come", icon: CalendarClock, color: GREEN, list: coming, past: false },
            { key: "over", title: "Past", note: "Already finished", icon: History, color: MENU, list: over, past: true },
          ]
            .filter((g) => g.list.length > 0)
            .map((g) => (
              <div key={g.key} className="space-y-5">
                {when === "all" && (
                  <div style={tint(g.color)} className="gym-tile flex items-center gap-3 rounded-2xl px-4 py-2.5">
                    <span className="gym-tile-icon relative grid size-8 shrink-0 place-items-center rounded-xl">
                      <g.icon className="size-4" />
                    </span>
                    <p className="relative min-w-0 flex-1">
                      <span className="block text-sm font-bold uppercase tracking-[0.12em]">{g.title}</span>
                      <span className="block text-xs text-muted-foreground">{g.note}</span>
                    </p>
                    <span className="relative font-display text-2xl font-semibold tabular-nums text-[var(--tile)]">{g.list.length}</span>
                  </div>
                )}
                <ul className={cn("grid gap-4 md:grid-cols-2", g.past && "[&>li]:opacity-85")}>
                  {g.list.map((s) => (
                    <SessionCard
                      key={s.id}
                      s={s}
                      onBookings={() => onBookings(s)}
                      onEdit={manage && canEdit && s.status === "scheduled" && !g.past ? () => onEdit(s) : undefined}
                      onAssign={!manage && canEdit && s.status === "scheduled" && !s.trainers.length && !g.past ? () => onAssign(s) : undefined}
                      onDelete={onDelete && (() => onDelete(s))}
                    />
                  ))}
                </ul>
              </div>
            ))}
        </div>
      )}
    </Section>
  );
}

/** One control of the filter bar under its name. */
function Filter({ icon: Icon, label, className, children }: { icon: LucideIcon; label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span aria-hidden className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        <Icon className="size-3.5 text-primary" /> {label}
      </span>
      {children}
    </div>
  );
}

const GREEN = "var(--primary)";
const MENU = "var(--page, var(--indigo))";

function SessionCard({ s, onBookings, onEdit, onAssign, onDelete }: { s: ClassSession; onBookings: () => void; onEdit?: () => void; onAssign?: () => void; onDelete?: () => void }) {
  const now = sessionState(s);
  const filled = Math.min(100, (s.booked_count / Math.max(1, s.capacity)) * 100);
  const off = now.key === "cancelled";
  // Green while it can be joined or is on, the menu colour once it is full or over, red if called off.
  const color = off ? "var(--alert)" : now.key === "full" || now.key === "done" ? MENU : GREEN;
  const other = off ? "var(--alert)" : color === GREEN ? MENU : GREEN;
  const minutes = Math.round((new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime()) / 60000);
  const length = minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}` : `${minutes}m`;
  const day = isoDay(new Date(s.starts_at));
  const when = day === isoDay(new Date()) ? "Today" : day === isoDay(addDays(new Date(), 1)) ? "Tomorrow" : format(new Date(s.starts_at), "EEE d MMM");
  const chip = "flex min-w-0 items-center gap-1.5 rounded-full border bg-background/50 px-2.5 py-1 text-xs";
  return (
    <li
      style={{ ...tint(color), "--other": other } as React.CSSProperties}
      className="gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]"
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
      <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_26%,var(--card)))] p-4">
        <Dumbbell aria-hidden className="pointer-events-none absolute -bottom-7 right-10 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
        <div className="relative grid min-w-24 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,var(--tile),color-mix(in_oklab,var(--tile)_55%,#000))] px-3 py-2.5 text-center text-white shadow-[0_14px_26px_-12px_var(--tile)]">
          <span className="mb-1.5 w-full border-b border-white/30 pb-1.5 text-[11px] font-bold uppercase leading-none tracking-[0.08em]">{when}</span>
          <span className="font-display text-2xl font-semibold leading-none tabular-nums">{timeOnly(s.starts_at)}</span>
          <span className="mt-1 text-[11px] font-medium leading-none opacity-85">to {timeOnly(s.ends_at)}</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <p className={cn("line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide", off && "line-through opacity-70")}>{s.name}</p>
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--tile)_50%,transparent)] bg-background/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--tile)]">
            {now.key === "done" ? <Clock className="size-3" /> : <span aria-hidden className={cn("size-1.5 rounded-full bg-[var(--tile)]", now.key === "live" && "animate-pulse")} />}
            {now.label}
          </span>
        </div>
        {onDelete && (
          <Button variant="ghost" size="icon-sm" className="gym-press relative -mr-1 shrink-0 self-start rounded-lg text-muted-foreground hover:bg-alert/15 hover:text-alert" aria-label={`Delete ${s.name}`} onClick={onDelete}>
            <Trash2 />
          </Button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3.5 p-4">
        <div className="flex flex-wrap gap-2">
          <span className={cn(chip, !s.trainers.length && "border-alert/40 font-semibold text-alert")}>
            <UserRound className={cn("size-3.5 shrink-0", s.trainers.length && "text-[var(--tile)]")} /> <span className="truncate">{s.trainer_name ?? "No trainer yet"}</span>
          </span>
          {s.room && (
            <span className={chip}>
              <MapPin className="size-3.5 shrink-0 text-[var(--other)]" /> <span className="truncate">{s.room}</span>
            </span>
          )}
          <span className={chip}>
            <Hourglass className="size-3.5 shrink-0 text-[var(--tile)]" /> {length}
          </span>
          {s.run && s.run.days > 1 && (
            <span className={chip}>
              <Repeat className="size-3.5 shrink-0 text-[var(--other)]" />
              <span className="truncate">
                Daily, {format(parseISO(s.run.from), "d MMM")} to {format(parseISO(s.run.to), "d MMM")}
              </span>
            </span>
          )}
        </div>

        <div className="mt-auto rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_12%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-3.5 py-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="flex items-baseline gap-1.5">
              <span className="font-display text-3xl font-semibold leading-none tabular-nums text-[var(--tile)]">{s.booked_count}</span>
              <span className="text-xs text-muted-foreground">of {s.capacity} seats booked</span>
            </p>
            {s.waitlist_count > 0 ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--other)]">
                <Users className="size-3.5" /> {s.waitlist_count} waiting
              </span>
            ) : (
              <span className="font-display text-lg font-semibold tabular-nums text-muted-foreground">{Math.round(filled)}%</span>
            )}
          </div>
          <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-foreground/10" role="progressbar" aria-label={`${s.booked_count} of ${s.capacity} seats booked`} aria-valuemin={0} aria-valuemax={s.capacity} aria-valuenow={Math.min(s.booked_count, s.capacity)}>
            <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--tile),var(--other))] transition-[width]" style={{ width: `${filled}%` }} />
          </div>
        </div>

        <div className={cn("grid gap-2", (onEdit || onAssign) && "grid-cols-2")}>
          <Button size="sm" className="gym-press h-10 rounded-xl border border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[color-mix(in_oklab,var(--tile)_20%,transparent)] font-semibold text-foreground hover:bg-[color-mix(in_oklab,var(--tile)_34%,transparent)]" aria-label={`Bookings for ${s.name}`} onClick={onBookings}>
            <Users /> Bookings
          </Button>
          {onEdit && (
            <Button variant="outline" size="sm" className="gym-press h-10 rounded-xl" aria-label={`Edit ${s.name}`} onClick={onEdit}>
              <Pencil /> Edit
            </Button>
          )}
          {onAssign && (
            <Button size="sm" className="gym-press h-10 rounded-xl font-semibold" aria-label={`Assign trainer to ${s.name}`} onClick={onAssign}>
              <UserPlus /> Assign trainer
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}
