"use client";

import * as React from "react";
import { Ban, CalendarClock, Check, CheckCheck, Pencil, Plus, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { Empty, ErrorBox, FormRow, Loading } from "@/components/app/ui-bits";
import { DatePicker } from "@/components/app/pickers";
import { TimePicker } from "@/components/app/time-picker";
import { DialogBody, FormButtons, FormError, PersonAvatar, SearchBox } from "@/components/app/section-kit";
import { ClashAlert } from "@/components/app/classes/clash-alert";
import { kindOf, sessionState, useTrainers } from "@/components/app/classes/shared";
import { TrainersPicker } from "@/components/app/classes/trainer-picker";
import { useAuth } from "@/lib/auth";
import { useFetch } from "@/hooks/use-fetch";
import { api, ApiError, errMsg, type Page } from "@/lib/api";
import { fieldErrors } from "@/lib/errors";
import { date, dateTime, timeOnly, titleCase } from "@/lib/format";
import type { ClassBooking, ClassSession, Member, TrainerClash } from "@/lib/types";
import { cn } from "@/lib/utils";

const field = "h-11 rounded-xl";

/** The local date and time of an ISO string, as `yyyy-mm-dd` and `hh:mm`; empty when unset. */
function split(iso: string | null | undefined): [string, string] {
  if (!iso) return ["", ""];
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return [`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, `${p(d.getHours())}:${p(d.getMinutes())}`];
}

const dayCount = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

/** A class held every day from a start date to an end date, between two times of day. */
export function SessionForm({ session, onClose, onSaved, onDelete }: { session: ClassSession | null; onClose: () => void; onSaved: () => void; onDelete?: () => void }) {
  const { can } = useAuth();
  const trainers = useTrainers(can("members"));
  const [f, setF] = React.useState(() => {
    const [day, start] = split(session?.starts_at);
    return {
      name: session?.name ?? "",
      from: session?.run?.from ?? day,
      to: session?.run?.to ?? day,
      start,
      end: split(session?.ends_at)[1],
      capacity: String(session?.capacity ?? 20),
      room: session?.room ?? "",
      cutoff: String(session?.cancel_cutoff_minutes ?? 120),
    };
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const [people, setPeople] = React.useState<number[]>(session?.trainers ?? []);
  // A new one made here is always an event; only a template makes classes.
  const noun = session ? kindOf(session) : "event";
  const Noun = noun === "class" ? "Class" : "Event";
  /** The classes this one runs into, and the next time its trainers are free. */
  const [clash, setClash] = React.useState<TrainerClash | null>(null);
  const [clashError, setClashError] = React.useState<string | null>(null);
  const [moved, setMoved] = React.useState<string | null>(null);

  const days = f.from && f.to && f.to >= f.from ? dayCount(f.from, f.to) : 0;

  /** Creates or changes the class; `into` lists the clashing classes to merge with. */
  const send = (into: number[]) =>
    api<{ saved: number; merged: number; removed: number }>(session ? `/class-sessions/${session.id}/run/` : "/class-sessions/run/", {
      method: session ? "PUT" : "POST",
      body: {
        name: f.name.trim(),
        description: session?.description ?? "",
        trainers: people,
        from_date: f.from,
        to_date: f.to,
        start_time: f.start,
        end_time: f.end,
        capacity: Number(f.capacity),
        room: f.room,
        cancel_cutoff_minutes: Number(f.cutoff),
        into,
      },
    });
  const clashOf = (err: unknown) => (err instanceof ApiError && err.code === "trainer_conflict" ? (err.data as unknown as TrainerClash) : null);

  function done(message: string) {
    toast.success(message);
    onSaved();
    onClose();
  }

  async function merge() {
    if (!clash) return;
    setBusy(true);
    setClashError(null);
    try {
      await send(clash.conflicts.map((c) => c.id));
      done(`${Noun}s merged.`);
    } catch (err) {
      const more = clashOf(err);
      // The wider time runs into further classes: list them all, so merging again takes them in too.
      if (more) setClash({ conflicts: [...clash.conflicts, ...more.conflicts.filter((c) => !clash.conflicts.some((x) => x.id === c.id))], next_free: clash.next_free });
      else setClashError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  function reschedule() {
    if (!clash) return;
    const free = clash.next_free;
    if (free) {
      const [from, start] = split(free.starts_at);
      const end = split(free.ends_at)[1];
      // A single class may be offered another date; a longer one keeps its dates and changes its hours.
      setF((x) => ({ ...x, start, end, ...(days <= 1 ? { from, to: from } : {}) }));
      setMoved("Moved to the next time the trainers are free. Check it, then save.");
    } else setMoved("Choose other times or dates, then save.");
    setClash(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setError(null);
    const missing: Record<string, string> = {};
    if (!f.name.trim()) missing.name = `Enter the ${noun} name.`;
    if (!f.from) missing.from_date = "Pick the start date.";
    if (!f.to) missing.to_date = "Pick the end date.";
    if (!f.start) missing.start_time = "Pick the start time.";
    if (!f.end) missing.end_time = "Pick the end time.";
    else if (f.start && f.end <= f.start) missing.end_time = "Must be after the start time.";
    if (!f.room.trim()) missing.room = "Enter the room.";
    if (!f.capacity || Number(f.capacity) < 1) missing.capacity = "Enter the seats.";
    if (f.cutoff === "") missing.cancel_cutoff_minutes = "Enter the minutes.";
    if (Object.keys(missing).length) return setErrors(missing);
    setBusy(true);
    setMoved(null);
    try {
      const got = await send([]);
      done(got.saved > 1 ? `${Noun} saved on ${got.saved} days.` : `${Noun} saved.`);
    } catch (err) {
      const found = clashOf(err);
      if (found) {
        setClashError(null);
        setClash(found);
      } else {
        const fields = fieldErrors(err);
        setErrors(fields);
        setError(Object.keys(fields).length ? null : errMsg(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogBody
      icon={session ? Pencil : Plus}
      color="var(--indigo)"
      title={session ? `Edit ${noun}` : "New event"}
      description={session ? `Changes apply to every day of this ${noun} that has not started yet.` : "Held every day from the start date to the end date, at the same time. For one day a week, use a weekly template."}
    >
      <form onSubmit={save} className="grid gap-4">
        <FormRow label={`${Noun} name`} htmlFor="ss-name" error={errors.name} required>
          <Input id="ss-name" className={field} placeholder="Morning HIIT" value={f.name} onChange={(e) => set("name", e.target.value)} required />
        </FormRow>

        <fieldset className="grid gap-3 rounded-2xl border bg-muted/30 p-3.5">
          <legend className="px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Dates it runs</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormRow label="Start date" htmlFor="ss-from" error={errors.from_date} required>
              {/* Moving the start past the end drags the end along. */}
              <DatePicker id="ss-from" label="Start date" className="w-full" value={f.from} onChange={(from) => setF((x) => ({ ...x, from, to: !x.to || x.to < from ? from : x.to }))} />
            </FormRow>
            <FormRow label="End date" htmlFor="ss-to" error={errors.to_date} required>
              <DatePicker id="ss-to" label="End date" className="w-full" min={f.from || undefined} value={f.to} onChange={(to) => setF((x) => ({ ...x, to, from: x.from || to }))} />
            </FormRow>
          </div>
        </fieldset>

        <fieldset className="grid gap-3 rounded-2xl border bg-muted/30 p-3.5">
          <legend className="px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Time each day</legend>
          <div className="grid grid-cols-2 gap-3">
            <FormRow label="From" htmlFor="ss-start" error={errors.start_time} required>
              <TimePicker id="ss-start" label="From time" className="w-full" allowNow={false} value={f.start} onChange={(v) => set("start", v)} />
            </FormRow>
            <FormRow label="To" htmlFor="ss-end" error={errors.end_time} required>
              <TimePicker id="ss-end" label="To time" className="w-full" allowNow={false} value={f.end} onChange={(v) => set("end", v)} />
            </FormRow>
          </div>
          <p aria-live="polite" className="flex items-start gap-2 text-xs text-muted-foreground">
            <CalendarClock className="mt-px size-3.5 shrink-0 text-primary" />
            {!days || !f.start || !f.end
              ? "Pick the dates and both times."
              : `${days === 1 ? `Once, on ${date(f.from)}` : `Every day for ${days} days, ${date(f.from)} to ${date(f.to)}`}, ${f.start} to ${f.end}.`}
          </p>
        </fieldset>

        {moved && (
          <p role="status" className="rounded-xl border border-info/40 bg-info/10 px-3 py-2 text-sm">
            {moved}
          </p>
        )}
        <FormRow label="Trainers" htmlFor="ss-trainer" error={errors.trainers ?? errors.trainer} hint="Optional. If you leave it empty, the reception assigns the trainers.">
          <TrainersPicker id="ss-trainer" trainers={trainers} current={session} value={people} onChange={setPeople} />
        </FormRow>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormRow label="Room" htmlFor="ss-room" error={errors.room} required>
            <Input id="ss-room" className={field} placeholder="Studio A" value={f.room} onChange={(e) => set("room", e.target.value)} required />
          </FormRow>
          <FormRow label="Capacity" htmlFor="ss-cap" error={errors.capacity} hint="Seats each day." required>
            <Input id="ss-cap" type="number" min="1" className={field} value={f.capacity} onChange={(e) => set("capacity", e.target.value)} required />
          </FormRow>
          <FormRow label="Cancel cutoff" htmlFor="ss-cut" error={errors.cancel_cutoff_minutes} hint="Minutes before the start." required>
            <Input id="ss-cut" type="number" min="0" className={field} value={f.cutoff} onChange={(e) => set("cutoff", e.target.value)} required />
          </FormRow>
        </div>
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label={`Save ${noun}`} />
        {session && onDelete && (
          <Button type="button" variant="ghost" className="gym-press h-10 rounded-xl text-alert hover:bg-alert/10 hover:text-alert" disabled={busy} onClick={onDelete}>
            <Trash2 /> Delete {noun}
          </Button>
        )}
      </form>
      <ClashAlert clash={clash} name={f.name.trim()} days={days} busy={busy} error={clashError} onMerge={merge} onReschedule={reschedule} onCancel={() => setClash(null)} />
    </DialogBody>
  );
}

/** Who is in a session: attendance, the waitlist, booking a member in, and calling it off. */
export function Bookings({ session, manage, author, onChanged }: { session: ClassSession; manage: boolean; /** The manager, who may also call a session off. */ author: boolean; onChanged: () => void }) {
  const { can } = useAuth();
  const canEdit = can("classes", "edit");
  const id = session.id;
  const bookings = useFetch<Page<ClassBooking> | ClassBooking[]>(`/class-sessions/${id}/bookings/`);
  const rows = (Array.isArray(bookings.data) ? bookings.data : (bookings.data?.results ?? [])).filter((b) => b.status !== "cancelled");
  const seated = rows.filter((b) => b.status !== "waitlist");
  /** Ticks changed since the last save; everyone else keeps what the server says. */
  const [marks, setMarks] = React.useState<Record<number, boolean>>({});
  const isPresent = (b: ClassBooking) => marks[b.id] ?? b.status === "attended";
  const present = seated.filter(isPresent).length;
  const [memberQ, setMemberQ] = React.useState("");
  const term = memberQ.trim();
  const found = useFetch<Page<Member>>(manage && term.length >= 2 ? "/members/" : null, { q: term, status: "active" });
  const [cancelling, setCancelling] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      bookings.reload();
      onChanged();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const started = new Date(session.starts_at).getTime() <= Date.now();
  const cancelled = session.status === "cancelled";
  const now = sessionState(session);
  const full = session.booked_count >= session.capacity;

  const figures = [
    { label: "Booked", value: `${session.booked_count}/${session.capacity}`, color: now.color },
    { label: "Waitlist", value: session.waitlist_count, color: "var(--money)" },
    { label: "Present", value: present, color: "var(--success)" },
  ];

  return (
    <DialogBody icon={Users} color={now.color} title={session.name} description={`${dateTime(session.starts_at)} to ${timeOnly(session.ends_at)} · ${session.trainer_name ?? "No trainer"}${session.room ? ` · ${session.room}` : ""}`}>
      <div className="grid min-w-0 gap-4">
        <dl className="grid grid-cols-3 gap-2">
          {figures.map((x) => (
            <div key={x.label} style={tint(x.color)} className="gym-row rounded-2xl px-3 py-2 text-center">
              <dt className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">{x.label}</dt>
              <dd className="font-display text-2xl font-semibold tabular-nums text-[var(--tile)]">{x.value}</dd>
            </div>
          ))}
        </dl>

        {cancelled && <p className="rounded-xl border border-alert/40 bg-alert/10 px-3 py-2 text-sm font-medium text-destructive">This session was cancelled.</p>}

        {bookings.loading && !bookings.data ? (
          <Loading />
        ) : bookings.error ? (
          <ErrorBox message={bookings.error} onRetry={bookings.reload} />
        ) : rows.length === 0 ? (
          <Empty title="No bookings yet" hint={manage && !cancelled && !started ? "Search below to book a member in." : undefined} />
        ) : (
          <ul className="space-y-2">
            {rows.map((b) => {
              const waiting = b.status === "waitlist";
              const here = isPresent(b);
              return (
                <li key={b.id} style={tint(waiting ? "var(--money)" : here ? "var(--success)" : "var(--info)")} className="gym-row flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl px-3 py-2.5">
                  <PersonAvatar name={b.member_name ?? "?"} className="size-10" />
                  <div className="min-w-0 flex-1 basis-28">
                    <p className="truncate text-sm font-semibold">{b.member_name}</p>
                    <p className="truncate text-xs text-muted-foreground">{b.member_phone || "No phone"}</p>
                  </div>
                  {waiting ? (
                    <span className="rounded-full bg-money/15 px-2.5 py-1 text-xs font-semibold text-money ring-1 ring-money/25">Waitlist{b.waitlist_position ? ` #${b.waitlist_position}` : ""}</span>
                  ) : canEdit && !cancelled ? (
                    <button
                      type="button"
                      aria-pressed={here}
                      aria-label={`Attended: ${b.member_name}`}
                      onClick={() => setMarks((m) => ({ ...m, [b.id]: !here }))}
                      className={cn(
                        "gym-press inline-flex h-8 w-24 cursor-pointer items-center justify-center gap-1.5 rounded-full border text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                        here ? "border-success bg-success/15 text-success" : "border-dashed text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {here && <Check className="size-3.5" />} {here ? "Present" : "Absent"}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-muted-foreground">{titleCase(b.status)}</span>
                  )}
                  {manage && canEdit && !cancelled && (
                    <Button variant="ghost" size="sm" className="gym-press h-8 rounded-lg text-alert hover:bg-alert/10 hover:text-alert" disabled={busy} aria-label={`Cancel booking for ${b.member_name}`} onClick={() => run(() => api(`/class-bookings/${b.id}/cancel/`, { method: "POST" }), "Booking cancelled.")}>
                      Cancel
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {canEdit && !cancelled && seated.length > 0 && (
          <Button
            className="gym-press h-11 rounded-xl font-semibold"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api(`/class-sessions/${id}/attendance/`, { method: "POST", body: { marks: seated.map((b) => ({ booking: b.id, attended: isPresent(b) })) } });
              }, "Attendance saved.")
            }
          >
            <CheckCheck /> Save attendance
          </Button>
        )}

        {manage && canEdit && !cancelled && !started && (
          <div className="grid gap-2 border-t border-dashed pt-4">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              <UserPlus className="size-4 text-primary" /> Book a member in
              {full && <span className="text-xs font-normal text-money">Full, so they join the waitlist</span>}
            </p>
            <div className="[&>div]:sm:w-full">
              <SearchBox label="Search members to book" value={memberQ} onChange={setMemberQ} />
            </div>
            {term.length >= 2 && found.data && found.data.results.length === 0 && <p className="text-xs text-muted-foreground">No active member matches.</p>}
            {term.length >= 2 &&
              found.data?.results.slice(0, 5).map((m) => {
                const already = rows.some((b) => b.member === m.id);
                return (
                  <div key={m.id} style={tint("var(--primary)")} className="gym-row flex items-center gap-3 rounded-2xl px-3 py-2">
                    <PersonAvatar name={m.full_name} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{m.full_name}</p>
                      <p className="truncate text-xs text-muted-foreground">{m.phone}</p>
                    </div>
                    <Button
                      size="sm"
                      className="gym-press h-8 rounded-lg"
                      disabled={busy || already}
                      onClick={() =>
                        run(async () => {
                          await api(`/class-sessions/${id}/book/`, { method: "POST", body: { member: m.id } });
                          setMemberQ("");
                        }, "Member booked.")
                      }
                    >
                      {already ? "Booked" : "Book"}
                    </Button>
                  </div>
                );
              })}
          </div>
        )}

        {author && canEdit && !cancelled && (
          <div className="border-t border-dashed pt-4">
            {!cancelling ? (
              <Button variant="outline" className="gym-press h-10 w-full rounded-xl border-alert/40 text-alert hover:bg-alert/10 hover:text-alert" onClick={() => setCancelling(true)}>
                <Ban /> Cancel this {kindOf(session)}
              </Button>
            ) : (
              <div className="grid gap-3 rounded-2xl border border-alert/40 bg-alert/10 p-3.5">
                <p className="flex items-start gap-2 text-sm">
                  <CalendarClock className="mt-0.5 size-4 shrink-0 text-alert" /> Every booking is cancelled and members are notified.
                </p>
                <Input aria-label="Reason for cancelling" className={field} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" />
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" className="gym-press h-11 rounded-xl" onClick={() => setCancelling(false)}>
                    Keep {kindOf(session)}
                  </Button>
                  <Button variant="destructive" className="gym-press h-11 rounded-xl font-semibold" disabled={busy} onClick={() => run(() => api(`/class-sessions/${id}/cancel/`, { method: "POST", body: { reason } }), "Session cancelled.")}>
                    <Ban /> Cancel {kindOf(session)}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DialogBody>
  );
}
