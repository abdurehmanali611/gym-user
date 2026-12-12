"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { format, parseISO, startOfMonth, subMonths } from "date-fns";
import { Activity, Award, Briefcase, CalendarCheck, CalendarDays, CalendarX, ChartColumn, ClipboardList, Dumbbell, Fingerprint, History, IdCard, MapPin, Scale, UserRound, Users } from "lucide-react";
import { PlanList, ProgressList, TrainerAbout, TrainerPerformance, progressByMember } from "@/components/app/trainers/employee-tabs";
import { ATTENDANCE_DAYS, DoorAttendance } from "@/components/app/trainers/door-attendance";
import { CHIP, TrainerProfile } from "@/components/app/trainers/profile";
import { Columns, Count, DateBlock, Figure, GREEN, Panel, PersonTile, Records, Timeline, WARM } from "@/components/app/trainers/showcase";
import { Divider, Empty, ErrorBox, Loading, NoAccess, StatusBadge } from "@/components/app/ui-bits";
import { useAll, useFetch } from "@/hooks/use-fetch";
import { useAuth } from "@/lib/auth";
import { date, dateTime, timeOnly } from "@/lib/format";
import { STATUS_COLOR } from "@/lib/member-look";
import type { ClassSession, Member, Progress, Staff, TrainerOption, WorkoutPlan } from "@/lib/types";

const SHOWN = 50;
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const SCROLL = "max-h-[34rem] overflow-y-auto pr-1";

/** The classes still to come, each as a ticket with its date and how full it is. */
function Agenda({ rows }: { rows: ClassSession[] }) {
  return (
    <ul className={`grid gap-3 ${SCROLL}`}>
      {rows.slice(0, SHOWN).map((s, i) => (
        <li key={s.id} className="flex items-center gap-4 rounded-3xl bg-[linear-gradient(90deg,color-mix(in_oklab,var(--tile)_14%,transparent),transparent)] p-2.5">
          <DateBlock iso={s.starts_at} solid={i === 0} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2">
              <span className="truncate text-lg font-semibold uppercase leading-tight">{s.name}</span>
              {i === 0 && <span className="shrink-0 rounded-full bg-[var(--tile)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#08110e]">Next up</span>}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {timeOnly(s.starts_at)} – {timeOnly(s.ends_at)}
              {s.room && (
                <>
                  {" "}
                  · <MapPin className="inline size-3" /> {s.room}
                </>
              )}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-background/70">
                <span className="block h-full rounded-full bg-[var(--tile)]" style={{ width: `${Math.min(percent(s.booked_count, s.capacity), 100)}%` }} />
              </span>
              <span className="shrink-0 text-xs font-semibold tabular-nums">
                {s.booked_count}/{s.capacity} booked
              </span>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** An employee trainer: who they are, how they are doing, their classes, members and history. */
export default function EmployeeTrainerPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const allowed = can("freelancers") && can("members");
  const trainers = useFetch<TrainerOption[]>(allowed ? "/trainers/" : null);
  const members = useAll<Member>(allowed ? "/members/" : null, { assigned_trainer: id });
  const classes = useAll<ClassSession>(allowed && can("classes") ? "/class-sessions/" : null, { trainer: id });
  // The staff account (when they joined, their username) is the manager's to see.
  const account = useFetch<Staff>(allowed && can("staff") ? `/staff/${id}/` : null);
  const plans = useAll<WorkoutPlan>(allowed && can("workouts") ? "/workout-plans/" : null, { trainer: id });
  const progress = useAll<Progress>(allowed && can("workouts") ? "/progress/" : null, { trainer: id });
  const [now] = React.useState(() => new Date());

  if (!allowed) return <NoAccess />;
  if (trainers.error) return <ErrorBox message={trainers.error} onRetry={trainers.reload} />;
  if (!trainers.data) return <Loading />;
  const trainer = trainers.data.find((t) => String(t.id) === id);
  if (!trainer) return <Empty title="Trainer not found" hint="This account is no longer a trainer at this branch." />;

  const sessions = [...(classes.data ?? [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const upcoming = sessions.filter((s) => parseISO(s.ends_at) >= now && s.status === "scheduled");
  const past = sessions.filter((s) => parseISO(s.ends_at) < now).reverse();
  const held = past.filter((s) => s.status === "scheduled");
  const seats = held.reduce((n, s) => n + s.capacity, 0);
  const filled = held.reduce((n, s) => n + s.booked_count, 0);
  const hours = held.reduce((n, s) => n + (parseISO(s.ends_at).getTime() - parseISO(s.starts_at).getTime()) / 3600000, 0);
  const coached = members.data ?? [];

  // Six months up to this one.
  const months = Array.from({ length: 6 }, (_, i) => startOfMonth(subMonths(now, 5 - i))).map((m) => {
    const key = format(m, "yyyy-MM");
    const rows = held.filter((s) => format(parseISO(s.starts_at), "yyyy-MM") === key);
    const booked = rows.reduce((n, s) => n + s.booked_count, 0);
    return { key, label: format(m, "MMM"), value: percent(booked, rows.reduce((n, s) => n + s.capacity, 0)), note: `${rows.length} held, ${booked} booked` };
  });

  const figure = (n: React.ReactNode) => (classes.data ? n : "…");
  // Narrowed here too, so a server that does not know the `trainer` filter cannot mix in other people's records.
  const written = (plans.data ?? []).filter((p) => String(p.trainer) === id);
  const mine = new Map(coached.map((m) => [m.id, m.full_name]));
  const tracked = progressByMember((progress.data ?? []).filter((p) => mine.has(p.member)), mine);
  const years = trainer.years_experience;
  const joined = trainer.joined_on ?? account.data?.date_joined.slice(0, 10);

  return (
    <>
      <TrainerProfile
        name={trainer.name}
        photo={trainer.photo_url}
        phone={trainer.phone}
        kind="Employee trainer"
        kindIcon={Dumbbell}
        color={GREEN}
        badge={
          <>
            {account.data && (
              <span className={CHIP}>
                <IdCard className="size-4" /> {account.data.username}
              </span>
            )}
            {trainer.machine_id && (
              <span className={CHIP}>
                <Fingerprint className="size-4" /> Door ID #{trainer.machine_id}
              </span>
            )}
            {joined && (
              <span className={CHIP}>
                <CalendarCheck className="size-4" /> Joined {date(joined)}
              </span>
            )}
          </>
        }
        facts={[
          { label: "Speciality", value: trainer.specialty || "Not set", icon: Award },
          { label: "Experience", value: years == null ? "Not set" : `${years} ${years === 1 ? "year" : "years"}`, icon: Briefcase },
          { label: "Active members", value: trainer.clients, icon: Users },
          { label: "Events & classes taught", value: figure(held.length), icon: History },
        ]}
      />

      <Divider />

      {/* Who they are on the left, what they do on the right; each column flows on its own, so cards never leave gaps. */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5 lg:grid-cols-2 lg:items-start xl:flex xl:flex-col xl:items-stretch xl:*:last:flex-1">
          <Panel title="About" subtitle="Profile and credentials" icon={IdCard} color={WARM}>
            <TrainerAbout trainer={trainer} joined={joined} />
          </Panel>
          <Panel title="Turnout" subtitle="How full their events and classes were, last 6 months" icon={ChartColumn} color={WARM}>
            <Records state={classes} count={months.length} icon={ChartColumn} empty="No events or classes yet">
              <Columns data={months} />
              </Records>
          </Panel>
          {can("workouts") && (
            <Panel title="Members' progress" subtitle="Change since the first record" icon={Scale} color={WARM} fill>
              <Records state={progress} count={tracked.length} icon={Scale} empty="No progress recorded" hint="Weight and body fat logged for their members appear here.">
                {/* Fills whatever height the column gives it, and scrolls inside. */}
                <div className="relative min-h-[34rem] flex-1">
                  <div className="absolute inset-0 overflow-y-auto pr-1">
                    <ProgressList rows={tracked} />
                  </div>
                </div>
              </Records>
            </Panel>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5 xl:*:last:flex-1">
          <Panel title="Performance" subtitle="Turnout, reliability and follow-up" icon={Activity} color={GREEN}>
            <TrainerPerformance
              held={held}
              cancelled={past.length - held.length}
              fill={percent(filled, seats)}
              bookings={filled}
              members={coached.length}
              tracked={can("workouts") ? tracked.length : null}
              plans={can("workouts") ? written : null}
            />
          </Panel>
          {can("door") && (
            <Panel title="Attendance" subtitle={`Their visits over the last ${ATTENDANCE_DAYS} days`} icon={CalendarCheck} color={WARM}>
              <DoorAttendance machineId={trainer.machine_id} noId="Edit this account under Settings, Staff, and record their biometric consent. Then enrol them on the door device with the ID it gives." />
            </Panel>
          )}
          <Panel title="Assigned events & classes" subtitle="What is coming up" icon={CalendarDays} color={GREEN} aside={classes.data && <Count value={upcoming.length} label="upcoming" />}>
            <Records state={classes} count={upcoming.length} icon={CalendarX} empty="Nothing upcoming" hint="Assign this trainer on the Events & Classes page.">
              <Agenda rows={upcoming} />
            </Records>
          </Panel>
          <Panel title="Assigned members" subtitle="The people they coach" icon={Users} color={WARM} aside={members.data && <Count value={coached.length} label={coached.length === 1 ? "member" : "members"} />}>
            <Records state={members} count={coached.length} icon={UserRound} empty="No assigned members" hint="Assign this trainer from a member's page.">
              <ul className={`grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4 ${SCROLL}`}>
                {coached.map((m) => (
                  <PersonTile key={m.id} name={m.full_name} line={m.plan_name ?? "No plan"} sub={m.phone} color={STATUS_COLOR[m.status]} tag={<StatusBadge status={m.status} />} />
                ))}
              </ul>
            </Records>
          </Panel>
        </div>
      </div>

      {can("workouts") && (
        <div className="mt-5">
          <Panel title="Workout plans" subtitle="Written by this trainer" icon={ClipboardList} color={GREEN} aside={plans.data && <Count value={written.length} label={written.length === 1 ? "plan" : "plans"} />}>
            <Records state={plans} count={written.length} icon={ClipboardList} empty="No workout plans" hint="Plans this trainer writes in the trainer app appear here.">
              <div className={SCROLL}>
                <PlanList plans={written} />
              </div>
            </Records>
          </Panel>
        </div>
      )}

      {/* The long record runs the full width underneath. */}
      <Panel title="Work history" subtitle="Classes already behind them" icon={History} color={GREEN} className="mt-5">
        <Records state={classes} count={past.length} icon={History} empty="Nothing in the past" hint="Events and classes this trainer has led appear here.">
          <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <div className="grid grid-cols-3 content-start gap-3 lg:grid-cols-1">
              <Figure label="Events & classes taught" value={held.length} />
              <Figure label="Hours on the floor" value={Math.round(hours * 10) / 10} />
              <Figure label="Cancelled" value={past.length - held.length} color={WARM} />
            </div>
            <div className={SCROLL}>
              <Timeline
                items={past.slice(0, SHOWN).map((s) => {
                  const off = s.status === "cancelled";
                  return {
                    key: s.id,
                    icon: off ? CalendarX : Dumbbell,
                    color: off ? "var(--alert)" : undefined,
                    title: s.name,
                    detail: [`${dateTime(s.starts_at)} – ${timeOnly(s.ends_at)}`, s.room].filter(Boolean).join(" · "),
                    end: off ? <StatusBadge status="cancelled" /> : `${s.booked_count}/${s.capacity}`,
                  };
                })}
              />
              {past.length > SHOWN && <p className="mt-3 text-center text-xs text-muted-foreground">Showing the latest {SHOWN} of {past.length}.</p>}
            </div>
          </div>
        </Records>
      </Panel>
    </>
  );
}
