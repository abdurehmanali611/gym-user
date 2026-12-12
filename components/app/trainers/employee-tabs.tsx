"use client";

import { ArrowDown, ArrowUp, Award, CalendarCheck, Dumbbell, Mail, Minus, Phone, Trophy, UserRound } from "lucide-react";
import { PersonAvatar } from "@/components/app/section-kit";
import { Figure, GREEN, Hollow, InfoList, Ring, WARM } from "@/components/app/trainers/showcase";
import { StatusBadge } from "@/components/app/ui-bits";
import { date, titleCase } from "@/lib/format";
import type { ClassSession, Progress, TrainerOption, WorkoutPlan } from "@/lib/types";
import { cn } from "@/lib/utils";

const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const HEADING = "mb-2 mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[var(--tile)]";

/** What was entered about the trainer when their account was made. */
export function TrainerAbout({ trainer, joined }: { trainer: TrainerOption; joined?: string }) {
  const certificates = trainer.certifications ?? [];
  const years = trainer.years_experience;
  return (
    <>
      <div className="flex items-center gap-4 rounded-3xl bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_30%,transparent),color-mix(in_oklab,var(--tile)_6%,transparent))] p-4">
        <p className="shrink-0 text-center leading-none">
          <span className="block font-display text-5xl font-semibold tabular-nums text-[var(--tile)]">{years ?? "—"}</span>
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{years === 1 ? "year" : "years"}</span>
        </p>
        <p className="min-w-0 border-l-2 border-[color-mix(in_oklab,var(--tile)_45%,transparent)] pl-4">
          <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Speciality</span>
          <span className="block break-words text-lg font-semibold leading-snug">{trainer.specialty || "Not set yet"}</span>
        </p>
      </div>
      <div className="mt-3">
        <InfoList
          items={[
            { icon: UserRound, label: "Gender", value: trainer.gender ? titleCase(trainer.gender) : "Not set" },
            { icon: Phone, label: "Phone", value: trainer.phone || "Not set" },
            { icon: Mail, label: "Email", value: trainer.email ? <a href={`mailto:${trainer.email}`} className="hover:underline">{trainer.email}</a> : "Not set" },
            { icon: CalendarCheck, label: "Joined", value: joined ? date(joined) : "—" },
          ]}
        />
      </div>
      <h3 className={HEADING}>Certificates</h3>
      {certificates.length ? (
        <ul className="grid grid-cols-3 gap-2">
          {certificates.map((url, i) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer" aria-label={`Open certificate ${i + 1}`} className="gym-press group block overflow-hidden rounded-2xl ring-2 ring-[color-mix(in_oklab,var(--tile)_55%,transparent)] outline-none focus-visible:ring-ring">
                {/* eslint-disable-next-line @next/next/no-img-element -- an uploaded certificate, on a remote host */}
                <img src={url} alt={`Certificate ${i + 1}`} className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-110" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 rounded-2xl border border-dashed px-3 py-3 text-xs text-muted-foreground">
          <Award className="size-4 shrink-0 text-[var(--tile)]" /> No certificates uploaded.
        </p>
      )}
    </>
  );
}

/** The workout plans this trainer has written, active ones first. */
export function PlanList({ plans }: { plans: WorkoutPlan[] }) {
  const rows = [...plans].sort((a, b) => Number(b.is_active) - Number(a.is_active) || (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {rows.map((p) => {
        const exercises = p.days.reduce((n, d) => n + (d.exercises?.length ?? 0), 0);
        return (
          <li key={p.id} className={cn("gym-lift relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_35%,transparent)] bg-[linear-gradient(150deg,color-mix(in_oklab,var(--tile)_18%,transparent),transparent_70%)] p-4", !p.is_active && "opacity-70")}>
            <Dumbbell aria-hidden className="pointer-events-none absolute -bottom-4 -right-3 size-20 -rotate-12 text-[var(--tile)] opacity-10" />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold uppercase leading-tight">{p.title}</p>
                <p className="truncate text-xs text-muted-foreground">for {p.member_name ?? "a member"}</p>
              </div>
              <StatusBadge status={p.is_active ? "active" : "inactive"} />
            </div>
            <div className="flex gap-4">
              {[
                [p.days.length, p.days.length === 1 ? "day" : "days"],
                [exercises, exercises === 1 ? "exercise" : "exercises"],
              ].map(([n, label]) => (
                <p key={label} className="flex items-baseline gap-1">
                  <span className="font-display text-3xl font-semibold tabular-nums text-[var(--tile)]">{n}</span>
                  <span className="text-xs text-muted-foreground">{label}</span>
                </p>
              ))}
            </div>
            {p.created_at && <p className="text-[11px] text-muted-foreground">Written {date(p.created_at.slice(0, 10))}</p>}
          </li>
        );
      })}
    </ul>
  );
}

type Measure = { now: number; change: number | null; series: number[] } | null;
export type MemberProgress = { member: number; name: string; entries: number; latest: string; weight: Measure; fat: Measure };

/** For each member: where they are now, and how far that is from their first record. */
export function progressByMember(entries: Progress[], names: Map<number, string>): MemberProgress[] {
  const groups = new Map<number, Progress[]>();
  for (const e of entries) groups.set(e.member, [...(groups.get(e.member) ?? []), e]);
  return Array.from(groups, ([member, list]) => {
    const rows = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const measure = (key: "weight" | "body_fat"): Measure => {
      const series = rows.flatMap((r) => (r[key] == null ? [] : [Number(r[key])]));
      if (!series.length) return null;
      const last = series[series.length - 1];
      return { now: last, change: series.length > 1 ? Math.round((last - series[0]) * 10) / 10 : null, series };
    };
    return { member, name: names.get(member) ?? "Member", entries: rows.length, latest: rows[rows.length - 1].date, weight: measure("weight"), fat: measure("body_fat") };
  }).sort((a, b) => b.latest.localeCompare(a.latest));
}

/** The shape of a measure over time. */
function Trend({ series }: { series: number[] }) {
  if (series.length < 2) return null;
  const low = Math.min(...series);
  const span = Math.max(...series) - low || 1;
  const points = series.map((v, i) => `${(i / (series.length - 1)) * 100},${26 - ((v - low) / span) * 22}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden className="mt-1 h-8 w-full">
      <polygon points={`0,30 ${points} 100,30`} className="fill-[color-mix(in_oklab,var(--tile)_18%,transparent)]" />
      <polyline points={points} fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" className="stroke-[var(--tile)]" />
    </svg>
  );
}

function Reading({ label, unit, value }: { label: string; unit: string; value: Measure }) {
  const change = value?.change;
  const Arrow = !change ? Minus : change > 0 ? ArrowUp : ArrowDown;
  return (
    <div className="min-w-0 rounded-2xl bg-card/80 px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <p className="font-display text-2xl font-semibold tabular-nums">{value ? `${value.now}${unit}` : "—"}</p>
        {change != null && (
          <p className="flex items-center gap-0.5 text-xs font-semibold tabular-nums text-[var(--tile)]" title="Since the first record">
            <Arrow className="size-3.5" /> {change > 0 ? "+" : ""}
            {change}
          </p>
        )}
      </div>
      {value && <Trend series={value.series} />}
    </div>
  );
}

export function ProgressList({ rows }: { rows: MemberProgress[] }) {
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.member} className="grid gap-3 rounded-3xl border border-[color-mix(in_oklab,var(--tile)_35%,transparent)] bg-[linear-gradient(150deg,color-mix(in_oklab,var(--tile)_18%,transparent),transparent_70%)] p-4">
          <div className="flex items-center gap-3">
            <PersonAvatar name={r.name} />
            <div className="min-w-0">
              <p className="truncate font-semibold">{r.name}</p>
              <p className="text-xs text-muted-foreground">
                {r.entries} {r.entries === 1 ? "record" : "records"} · latest {date(r.latest)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Reading label="Weight" unit=" kg" value={r.weight} />
            <Reading label="Body fat" unit="%" value={r.fat} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** How the trainer is doing: turnout, reliability and how closely they follow their members.
    `tracked` and `plans` are null for someone who may not see workouts. */
export function TrainerPerformance({ held, cancelled, fill, bookings, members, tracked, plans }: { held: ClassSession[]; cancelled: number; fill: number; bookings: number; members: number; tracked: number | null; plans: WorkoutPlan[] | null }) {
  const withPlan = Math.min(new Set((plans ?? []).filter((p) => p.is_active).map((p) => p.member)).size, members);
  const byName = new Map<string, { runs: number; booked: number; seats: number }>();
  for (const s of held) {
    const row = byName.get(s.name) ?? { runs: 0, booked: 0, seats: 0 };
    byName.set(s.name, { runs: row.runs + 1, booked: row.booked + s.booked_count, seats: row.seats + s.capacity });
  }
  const popular = Array.from(byName, ([name, r]) => ({ name, ...r, full: percent(r.booked, r.seats) }))
    .sort((a, b) => b.full - a.full)
    .slice(0, 3);

  return (
    <>
      <div className="grid grid-cols-2 items-start justify-items-center gap-5 sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
        <Ring value={fill} label="Seats filled" note={`${bookings} bookings`} color={GREEN} />
        <Ring value={percent(held.length, held.length + cancelled)} label="Events & classes held" note={`${cancelled} cancelled`} color={WARM} />
        {plans !== null && <Ring value={percent(withPlan, members)} label="Have a plan" note={`${withPlan} of ${members} members`} color={GREEN} />}
        {tracked !== null && <Ring value={percent(tracked, members)} label="Progress tracked" note={`${tracked} of ${members} members`} color={WARM} />}
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-[11rem_minmax(0,1fr)]">
        <Figure label="Bookings each" value={held.length ? Math.round((bookings / held.length) * 10) / 10 : 0} />
        {popular.length ? (
          <ol className="grid gap-2" aria-label="Most popular classes">
            {popular.map((c, i) => (
              <li key={c.name} className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-background/60 px-3 py-2">
                <span aria-hidden className="absolute inset-y-0 left-0 bg-[color-mix(in_oklab,var(--tile)_18%,transparent)]" style={{ width: `${Math.min(c.full, 100)}%` }} />
                <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-[var(--tile)] font-display font-semibold text-[#08110e]">{i === 0 ? <Trophy className="size-4" /> : i + 1}</span>
                <span className="relative min-w-0 flex-1 truncate font-semibold">{c.name}</span>
                <span className="relative shrink-0 text-xs text-muted-foreground">
                  {c.runs} held · <b className="text-foreground">{c.full}% full</b>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <Hollow icon={Trophy} title="Nothing held yet" hint="Their most popular events and classes will rank here." />
        )}
      </div>
    </>
  );
}
