"use client";

import * as React from "react";
import { addDays, parseISO } from "date-fns";
import { CalendarDays, CalendarRange, Check, Infinity as InfinityIcon, MapPin, Pencil, Plus, Repeat, Timer, Trash2, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { Empty, ErrorBox, FormRow, Loading } from "@/components/app/ui-bits";
import { DialogBody, FormButtons, FormError, SearchBox, Section, type View } from "@/components/app/section-kit";
import { useTrainers } from "@/components/app/classes/shared";
import { TemplateClasses } from "@/components/app/classes/template-classes";
import { TrainersPicker } from "@/components/app/classes/trainer-picker";
import { Spin } from "@/components/app/loaders";
import { TimePicker } from "@/components/app/time-picker";
import { DatePicker } from "@/components/app/pickers";
import { useAuth } from "@/lib/auth";
import type { FetchState } from "@/hooks/use-fetch";
import { api, errMsg } from "@/lib/api";
import { fieldErrors } from "@/lib/errors";
import { date, isoDay, WEEKDAYS } from "@/lib/format";
import type { ClassTemplate } from "@/lib/types";
import { cn } from "@/lib/utils";

const field = "h-11 rounded-xl";

const daysOf = (t: ClassTemplate) => (t.weekdays?.length ? t.weekdays : [t.weekday]);
/** "Every Monday", or "Mon, Wed, Fri" for several days. */
const dayNames = (days: number[]) => (days.length === 7 ? "Every day" : days.length === 1 ? `Every ${WEEKDAYS[days[0]]}` : days.map((d) => WEEKDAYS[d].slice(0, 3)).join(", "));

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toClock = (minutes: number) => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** The dates a template falls on: its days of the week, for `weeks` weeks from `from`. */
function runDates(from: string, weeks: number, days: number[]): Date[] {
  if (!from || !(weeks >= 1 && weeks <= 52)) return [];
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(parseISO(from), i)).filter((d) => days.includes((d.getDay() + 6) % 7));
}

/** The classes that repeat every week. */
export function Templates({ view, action, state, canDelete, onEdit }: { view: View; action?: React.ReactNode; state: FetchState<ClassTemplate[]>; canDelete: boolean; onEdit?: (t: ClassTemplate) => void }) {
  const [q, setQ] = React.useState("");
  const [viewing, setViewing] = React.useState<ClassTemplate | null>(null);
  const [removing, setRemoving] = React.useState<ClassTemplate | null>(null);
  const [busy, setBusy] = React.useState(false);
  const rows = state.data ?? [];
  const term = q.trim().toLowerCase();
  const shown = rows
    .filter((t) => !term || [t.name, t.trainer_name ?? "", t.room, ...daysOf(t).map((d) => WEEKDAYS[d])].some((v) => v.toLowerCase().includes(term)))
    .sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time));
  const active = rows.filter((t) => t.is_active).length;

  async function remove() {
    if (!removing) return;
    setBusy(true);
    try {
      await api(`/class-templates/${removing.id}/`, { method: "DELETE" });
      toast.success("Template deleted.");
      setRemoving(null);
      state.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section
      view={view}
      title="Weekly templates"
      subtitle={!state.data ? "Fetching templates…" : `${shown.length} ${shown.length === 1 ? "template" : "templates"} · ${active} active`}
      tools={
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <SearchBox label="Search templates" placeholder="Search templates" value={q} onChange={setQ} />
          {action}
        </div>
      }
    >
      {state.error ? (
        <ErrorBox message={state.error} onRetry={state.reload} />
      ) : !state.data ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Empty title={rows.length ? "No template matches" : "No templates yet"} hint={rows.length ? "Try a different class, day or trainer." : onEdit ? "A template describes a weekly class. Saving one puts its sessions on the schedule." : "The manager adds weekly classes here."} />
      ) : (
        <ul className="gym-fade-in grid gap-4 md:grid-cols-2">
          {shown.map((t) => (
            <TemplateCard key={t.id} t={t} onOpen={() => setViewing(t)} onEdit={onEdit ? () => onEdit(t) : undefined} onDelete={canDelete ? () => setRemoving(t) : undefined} />
          ))}
        </ul>
      )}

      <Dialog open={Boolean(viewing)} onOpenChange={(o) => !o && setViewing(null)}>
        {viewing && <TemplateClasses template={viewing} />}
      </Dialog>
      <Dialog open={Boolean(removing)} onOpenChange={(o) => !o && setRemoving(null)}>
        <DialogBody icon={Trash2} color="var(--alert)" title="Delete template" description="The weekly template is removed. Classes it already made move to Sessions. This cannot be undone.">
          <p className="rounded-2xl border border-alert/30 bg-alert/10 px-4 py-3 font-semibold">
            {removing?.name}
            {removing && (
              <span className="block text-xs font-normal text-muted-foreground">
                {dayNames(daysOf(removing))} at {removing.start_time.slice(0, 5)}
              </span>
            )}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={() => setRemoving(null)}>
              Keep template
            </Button>
            <Button type="button" variant="destructive" className="gym-press h-11 rounded-xl font-semibold" disabled={busy} onClick={remove}>
              {busy ? <Spin /> : <Trash2 />} {busy ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogBody>
      </Dialog>
    </Section>
  );
}

const GREEN = "var(--primary)";
const MENU = "var(--page, var(--indigo))";

/** A template, laid out like a session card: when it meets, what it is, and which days of the week. */
function TemplateCard({ t, onOpen, onEdit, onDelete }: { t: ClassTemplate; onOpen: () => void; onEdit?: () => void; onDelete?: () => void }) {
  const days = daysOf(t);
  // Green while it is running, the menu colour once switched off.
  const color = t.is_active ? GREEN : MENU;
  const other = t.is_active ? MENU : GREEN;
  const start = t.start_time.slice(0, 5);
  const minutes = t.duration_minutes;
  const length = minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}` : `${minutes}m`;
  const chip = "flex min-w-0 items-center gap-1.5 rounded-full border bg-background/50 px-2.5 py-1 text-xs";
  return (
    <li
      style={{ ...tint(color), "--other": other } as React.CSSProperties}
      className={cn("gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]", !t.is_active && "opacity-85")}
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
      <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_26%,var(--card)))] p-4">
        <Repeat aria-hidden className="pointer-events-none absolute -bottom-7 right-10 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
        <div className="relative grid min-w-24 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,var(--tile),color-mix(in_oklab,var(--tile)_55%,#000))] px-3 py-2.5 text-center text-white shadow-[0_14px_26px_-12px_var(--tile)]">
          <span className="mb-1.5 w-full border-b border-white/30 pb-1.5 text-[11px] font-bold uppercase leading-none tracking-[0.08em]">{days.length === 7 ? "Daily" : days.length === 1 ? WEEKDAYS[days[0]].slice(0, 3) : `${days.length} days`}</span>
          <span className="font-display text-2xl font-semibold leading-none tabular-nums">{start}</span>
          <span className="mt-1 text-[11px] font-medium leading-none opacity-85">to {toClock(toMinutes(start) + minutes)}</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <p className="line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide">{t.name}</p>
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--tile)_50%,transparent)] bg-background/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--tile)]">
            <span aria-hidden className="size-1.5 rounded-full bg-[var(--tile)]" />
            {t.is_active ? "Active" : "Inactive"}
          </span>
        </div>
        {onDelete && (
          <Button variant="ghost" size="icon-sm" className="gym-press relative -mr-1 shrink-0 self-start rounded-lg text-muted-foreground hover:bg-alert/15 hover:text-alert" aria-label={`Delete ${t.name}`} onClick={onDelete}>
            <Trash2 />
          </Button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3.5 p-4">
        <div className="flex flex-wrap gap-2">
          <span className={chip}>
            <UserRound className="size-3.5 shrink-0 text-[var(--tile)]" /> <span className="truncate">{t.trainer_name ?? "No trainer"}</span>
          </span>
          {t.room && (
            <span className={chip}>
              <MapPin className="size-3.5 shrink-0 text-[var(--other)]" /> <span className="truncate">{t.room}</span>
            </span>
          )}
          <span className={chip}>
            <Timer className="size-3.5 shrink-0 text-[var(--tile)]" /> {length}
          </span>
          <span className={chip}>
            <Users className="size-3.5 shrink-0 text-[var(--other)]" /> {t.capacity} seats
          </span>
        </div>

        <div className="mt-auto rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_12%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-3.5 py-3">
          <ul aria-label={dayNames(days)} className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((d, i) => (
              <li key={d} aria-hidden className={cn("grid h-8 place-items-center rounded-lg text-[11px] font-bold uppercase", days.includes(i) ? "bg-[var(--tile)] text-black shadow-[0_8px_16px_-10px_var(--tile)]" : "bg-foreground/5 text-muted-foreground")}>
                {d.slice(0, 2)}
              </li>
            ))}
          </ul>
          <p className="mt-2.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            {t.ongoing ? <InfinityIcon className="size-3.5 shrink-0 text-[var(--tile)]" /> : <CalendarRange className="size-3.5 shrink-0 text-[var(--tile)]" />}
            <span className="truncate">
              {t.starts_on && t.ongoing ? `From ${date(t.starts_on)} · no end date` : t.starts_on && t.weeks ? `From ${date(t.starts_on)} for ${t.weeks} ${t.weeks === 1 ? "week" : "weeks"}` : "No period set"}
            </span>
          </p>
        </div>

        <div className={cn("grid gap-2", onEdit && "grid-cols-2")}>
          <Button size="sm" className="gym-press h-10 rounded-xl font-semibold" aria-label={`Classes of ${t.name}`} onClick={onOpen}>
            <CalendarDays /> Classes
          </Button>
          {onEdit && (
            <Button variant="outline" size="sm" className="gym-press h-10 rounded-xl" aria-label={`Edit ${t.name}`} onClick={onEdit}>
              <Pencil /> Edit
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

/** Making sessions never double-books anyone: say when a busy trainer was left off. */
function warnClashes(n: number) {
  if (n) toast.warning(`${n} session${n === 1 ? " was" : "s were"} created without a trainer who already has a class then.`, { duration: 10000 });
}

export function TemplateForm({ template, onClose, onSaved }: { template: ClassTemplate | null; onClose: () => void; onSaved: () => void }) {
  const { can } = useAuth();
  const trainers = useTrainers(can("members"));
  const [f, setF] = React.useState(() => ({
    name: template?.name ?? "",
    days: template ? daysOf(template) : [0],
    start_time: template?.start_time?.slice(0, 5) ?? "18:00",
    end_time: toClock(toMinutes(template?.start_time ?? "18:00") + (template?.duration_minutes ?? 60)),
    capacity: String(template?.capacity ?? 20),
    room: template?.room ?? "",
    cutoff: String(template?.cancel_cutoff_minutes ?? 120),
    active: template?.is_active ?? true,
    starts_on: template ? (template.starts_on ?? "") : isoDay(new Date()),
    weeks: template ? String(template.weeks ?? "") : "4",
    ongoing: template?.ongoing ?? false,
  }));
  const [people, setPeople] = React.useState<number[]>(template?.trainers ?? []);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  // An end earlier than the start means past midnight, which is only believed up to 12 hours.
  const length = (toMinutes(f.end_time) - toMinutes(f.start_time) + 1440) % 1440;
  const dates = runDates(f.starts_on, Number(f.weeks), f.days);
  const toggleDay = (d: number) => set("days", f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort((a, b) => a - b));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const missing: Record<string, string> = {};
    if (!f.days.length) missing.weekdays = "Pick at least one day.";
    if (length < 5 || length > 720) missing.duration_minutes = "End time must be after the start time.";
    // Older templates may have no run; once one half is given the other is needed.
    if (!f.starts_on && (!template || f.ongoing || f.weeks)) missing.starts_on = "Pick the starting date.";
    if (!f.ongoing && !f.weeks && (!template || f.starts_on)) missing.weeks = "Say for how many weeks.";
    if (Object.keys(missing).length) {
      setErrors(missing);
      return;
    }
    setBusy(true);
    setErrors({});
    setError(null);
    const body: Record<string, unknown> = {
      name: f.name.trim(),
      description: template?.description ?? "",
      trainers: people,
      weekdays: f.days,
      start_time: f.start_time,
      duration_minutes: length,
      capacity: Number(f.capacity),
      room: f.room,
      cancel_cutoff_minutes: Number(f.cutoff),
      is_active: f.active,
    };
    body.ongoing = f.ongoing;
    if (f.starts_on && f.ongoing) Object.assign(body, { starts_on: f.starts_on, weeks: null });
    else if (f.starts_on && f.weeks) Object.assign(body, { starts_on: f.starts_on, weeks: Number(f.weeks) });
    try {
      const saved = await api<{ clashes: number }>(template ? `/class-templates/${template.id}/` : "/class-templates/", { method: template ? "PATCH" : "POST", body });
      warnClashes(saved.clashes);
      toast.success("Template saved.");
      onSaved();
      onClose();
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      setError(Object.keys(fields).length ? null : errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogBody icon={template ? Pencil : Plus} color="var(--people)" title={template ? "Edit template" : "New weekly template"} description="A class that repeats every week at the same time.">
      <form onSubmit={save} className="grid gap-4">
        <FormRow label="Class name" htmlFor="tp-name" error={errors.name} required>
          <Input id="tp-name" className={field} placeholder="Evening Yoga" value={f.name} onChange={(e) => set("name", e.target.value)} required />
        </FormRow>
        <div className="grid gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">
              Days <span className="font-normal text-muted-foreground">· pick one or more</span>
            </p>
            <div className="flex gap-1.5">
              {[
                { label: "Mon–Fri", days: [0, 1, 2, 3, 4] },
                { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
              ].map((q) => (
                <button key={q.label} type="button" onClick={() => set("days", q.days)} className="gym-press cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                  {q.label}
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Days of the week" className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((d, i) => {
              const on = f.days.includes(i);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  aria-label={d}
                  onClick={() => toggleDay(i)}
                  className={cn(
                    "gym-press flex cursor-pointer flex-col items-center gap-1 rounded-xl border py-2 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    on ? "border-primary bg-primary/20 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {d.slice(0, 3)}
                  <span aria-hidden className={cn("grid size-4 place-items-center rounded-full border", on ? "border-primary bg-primary text-primary-foreground" : "border-foreground/30")}>
                    {on && <Check className="size-3" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
          {errors.weekdays && <p className="text-xs text-destructive">{errors.weekdays}</p>}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormRow label="Start time" htmlFor="tp-time" error={errors.start_time} required>
            {/* Moving the start carries the end along, so the class keeps its length. */}
            <TimePicker id="tp-time" label="Start time" value={f.start_time} allowNow={false} onChange={(t) => setF((x) => ({ ...x, start_time: t, end_time: toClock(toMinutes(t) + ((toMinutes(x.end_time) - toMinutes(x.start_time) + 1440) % 1440)) }))} className="w-full" />
          </FormRow>
          <FormRow label="End time" htmlFor="tp-end" error={errors.duration_minutes} required>
            <TimePicker id="tp-end" label="End time" value={f.end_time} allowNow={false} onChange={(t) => set("end_time", t)} className="w-full" />
          </FormRow>
          <FormRow label="Capacity" htmlFor="tp-cap" error={errors.capacity} required>
            <Input id="tp-cap" type="number" min="1" className={field} value={f.capacity} onChange={(e) => set("capacity", e.target.value)} required />
          </FormRow>
          <FormRow label="Cancel cutoff (min)" htmlFor="tp-cut" error={errors.cancel_cutoff_minutes} required>
            <Input id="tp-cut" type="number" min="0" className={field} value={f.cutoff} onChange={(e) => set("cutoff", e.target.value)} required />
          </FormRow>
          <FormRow label="Trainers" htmlFor="tp-trainer" className="col-span-2" error={errors.trainers ?? errors.trainer} hint="Optional. If you leave it empty, the reception assigns the trainers.">
            <TrainersPicker id="tp-trainer" trainers={trainers} current={template} value={people} onChange={setPeople} />
          </FormRow>
          <FormRow label="Room" htmlFor="tp-room" className="col-span-2" error={errors.room} required>
            <Input id="tp-room" className={field} placeholder="Studio A" value={f.room} onChange={(e) => set("room", e.target.value)} required />
          </FormRow>
        </div>
        <div className="grid gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-3.5">
          <div role="radiogroup" aria-label="How long it runs" className="grid grid-cols-2 gap-2">
            {[
              { ongoing: false, label: "For some weeks", hint: "Ends by itself", icon: CalendarRange },
              { ongoing: true, label: "No end date", hint: "Every week, for good", icon: InfinityIcon },
            ].map((o) => {
              const on = f.ongoing === o.ongoing;
              return (
                <button
                  key={o.label}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setF((x) => ({ ...x, ongoing: o.ongoing, weeks: o.ongoing ? x.weeks : x.weeks || "4" }))}
                  className={cn(
                    "gym-press flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    on ? "border-primary bg-primary/15" : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <o.icon className={cn("size-5 shrink-0", on && "text-primary")} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{o.label}</span>
                    <span className="block text-xs text-muted-foreground">{o.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className={cn("grid gap-4", !f.ongoing && "grid-cols-2")}>
            <FormRow label="Starting date" htmlFor="tp-from" error={errors.starts_on} required={!template}>
              <DatePicker id="tp-from" label="Starting date" className="w-full" value={f.starts_on} min={template?.starts_on ?? isoDay(new Date())} onChange={(d) => set("starts_on", d)} />
            </FormRow>
            {!f.ongoing && (
              <FormRow label="Number of weeks" htmlFor="tp-weeks" error={errors.weeks} required={!template}>
                <Input id="tp-weeks" type="number" min="1" max="52" className={field} value={f.weeks} onChange={(e) => set("weeks", e.target.value)} required={!template} />
              </FormRow>
            )}
          </div>
          <p aria-live="polite" className="flex items-start gap-2 text-xs text-muted-foreground">
            {f.ongoing ? <InfinityIcon className="mt-px size-3.5 shrink-0 text-primary" /> : <CalendarRange className="mt-px size-3.5 shrink-0 text-primary" />}
            {f.ongoing ? (
              f.starts_on && f.days.length ? (
                <span>
                  <span className="font-semibold text-foreground">{dayNames(f.days)}</span> from {date(f.starts_on)}, with no end. The next 8 weeks are always on the schedule.
                </span>
              ) : (
                <span>Pick the days and a starting date.</span>
              )
            ) : dates.length ? (
              <span>
                <span className="font-semibold text-foreground">
                  {dates.length} {dates.length === 1 ? "class" : "classes"}
                </span>
                , the first on {date(isoDay(dates[0]))} and the last on {date(isoDay(dates[dates.length - 1]))}.
              </span>
            ) : (
              <span>Pick the days, a starting date and how many weeks it runs.</span>
            )}
          </p>
        </div>
        <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-sm", f.active ? "border-success/50 bg-success/10" : "bg-muted/40")}>
          <Checkbox checked={f.active} onCheckedChange={(c) => set("active", c === true)} className="size-4.5 border-foreground/60" />
          <span>
            <span className="font-semibold">Active</span>
            <span className="block text-xs text-muted-foreground">This weekly class is running.</span>
          </span>
        </label>
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label="Save template" />
      </form>
    </DialogBody>
  );
}
