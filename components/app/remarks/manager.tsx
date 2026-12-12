"use client";

import * as React from "react";
import { CalendarCheck, CircleCheck, CircleX, ClipboardCheck, ClipboardList, MessageSquareText, Undo2 } from "lucide-react";
import { ClassTile } from "@/components/app/classes/tiles";
import { Section, type View } from "@/components/app/section-kit";
import { CHIP, PANEL, PersonCard } from "@/components/app/trainers/person-card";
import { Divider, Empty, ErrorBox, Loading } from "@/components/app/ui-bits";
import { DateFilters, FilterBar, GREEN, lastDays, MENU, TrainerFilter, useTrainerOptions } from "@/components/app/remarks/shared";
import { useFetch } from "@/hooks/use-fetch";
import { dateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type Split = { done: number; not_done: number; pending: number };
type Decisions = { accepted: number; sent_back: number };
type Report = {
  trainers: { trainer: number; name: string; events: Split; classes: Split; plans: Decisions; progress: Decisions; feedback: number }[];
  not_done: { session: number; name: string; kind: "event" | "class"; starts_at: string; trainer_names: string; reason: string }[];
};
type Activity = {
  results: { type: "outcome" | "review" | "feedback"; id: number; at: string; ok: boolean | null; trainer_name: string; title: string; kind: string; detail: string; by_name: string | null }[];
};

const VIEWS: View[] = [
  { key: "report", label: "Reports", hint: "Trainers", icon: ClipboardList, color: GREEN },
  { key: "activity", label: "Activity", hint: "Entries", icon: ClipboardCheck, color: MENU },
];
const TYPES: View[] = [
  { key: "outcome", label: "Outcomes", hint: "", icon: CalendarCheck, color: GREEN },
  { key: "review", label: "Reviews", hint: "", icon: ClipboardCheck, color: MENU },
  { key: "feedback", label: "Feedback", hint: "", icon: MessageSquareText, color: GREEN },
];
const GRID = "gym-fade-in grid gap-4 md:grid-cols-2";

/** A small figure with what it counts. */
function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <span className="flex min-w-0 flex-col items-center rounded-xl bg-background/50 px-1 py-2">
      <span className="font-display text-2xl font-semibold leading-none tabular-nums" style={{ color }}>{value}</span>
      <span className="mt-1 truncate text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">{label}</span>
    </span>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={PANEL}>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <div className="grid grid-cols-3 gap-2">{children}</div>
    </div>
  );
}

/** The manager reads what the desk recorded about trainers. Nothing here changes anything. */
export function ManagerRemarks() {
  const [picked, setPicked] = React.useState("report");
  const [type, setType] = React.useState("");
  const [trainer, setTrainer] = React.useState("");
  const [range, setRange] = React.useState(() => lastDays(30));
  const trainers = useTrainerOptions();
  const params = { ...range, trainer: trainer || undefined };
  const report = useFetch<Report>("/remarks/report/", params);
  const activity = useFetch<Activity>("/remarks/activity/", params);

  const view = VIEWS.find((v) => v.key === picked)!;
  const entries = activity.data?.results ?? [];
  const shown = entries.filter((a) => !type || a.type === type);
  const bars = (
    <FilterBar>
      <TrainerFilter value={trainer} onChange={setTrainer} options={trainers} />
      <DateFilters range={range} setRange={setRange} />
    </FilterBar>
  );

  return (
    <>
      <h1 className="sr-only">Remark</h1>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        {VIEWS.map((v) => (
          <ClassTile
            key={v.key}
            view={v}
            count={v.key === "report" ? report.data?.trainers.length : activity.data ? entries.length : undefined}
            on={picked === v.key}
            onPick={() => { setPicked(v.key); setType(""); }}
            parts={
              v.key === "activity"
                ? TYPES.map((t) => ({
                    view: t,
                    count: activity.data ? entries.filter((a) => a.type === t.key).length : undefined,
                    on: picked === "activity" && type === t.key,
                    onPick: () => { setType(picked === "activity" && type === t.key ? "" : t.key); setPicked("activity"); },
                  }))
                : undefined
            }
          />
        ))}
      </div>

      <Divider />

      {picked === "report" ? (
        <Section view={view} title="Trainer reports" subtitle={!report.data ? "Fetching reports…" : `${report.data.trainers.length} ${report.data.trainers.length === 1 ? "trainer" : "trainers"} · ${report.data.not_done.length} not done`}>
          {bars}
          {report.error ? (
            <ErrorBox message={report.error} onRetry={report.reload} />
          ) : !report.data ? (
            <Loading />
          ) : report.data.trainers.length === 0 ? (
            <Empty title="No employee trainers" hint="Add trainers under Settings." />
          ) : (
            <>
              <ul className={cn(GRID, report.loading && "opacity-60")}>
                {report.data.trainers.map((t) => (
                  <PersonCard
                    key={t.trainer}
                    color={t.events.not_done + t.classes.not_done ? MENU : GREEN}
                    other={t.events.not_done + t.classes.not_done ? GREEN : MENU}
                    mark={ClipboardList}
                    name={t.name}
                    href={`/trainers/${t.trainer}`}
                    line={<span>{t.feedback} feedback</span>}
                    status={t.events.not_done + t.classes.not_done ? `${t.events.not_done + t.classes.not_done} not done` : "On track"}
                    statusIcon={t.events.not_done + t.classes.not_done ? CircleX : CircleCheck}
                  >
                    {([["Events", t.events], ["Classes", t.classes]] as const).map(([label, s]) => (
                      <Row key={label} label={label}>
                        <Stat label="Done" value={s.done} color="var(--primary)" />
                        <Stat label="Not done" value={s.not_done} color="var(--alert)" />
                        <Stat label="Unmarked" value={s.pending} color="var(--foreground)" />
                      </Row>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      {([["Plans", t.plans], ["Progress", t.progress]] as const).map(([label, d]) => (
                        <span key={label} className={CHIP}>
                          {label}: <b className="text-primary">{d.accepted}</b> accepted · <b className="text-alert">{d.sent_back}</b> sent back
                        </span>
                      ))}
                    </div>
                  </PersonCard>
                ))}
              </ul>
              {report.data.not_done.length > 0 && (
                <>
                  <h3 className="mb-3 mt-6 text-sm font-bold uppercase tracking-[0.12em]">Why they were not done</h3>
                  <ul className={GRID}>
                    {report.data.not_done.map((n) => (
                      <li key={n.session} className="min-w-0 rounded-2xl border border-alert/30 bg-alert/8 px-4 py-3">
                        <p className="font-semibold">{n.name}</p>
                        <p className="text-xs text-muted-foreground">{n.kind === "class" ? "Class" : "Event"} · {dateTime(n.starts_at)} · {n.trainer_names}</p>
                        <p className="mt-1.5 break-words text-sm">{n.reason}</p>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </Section>
      ) : (
        <Section view={view} subtitle={!activity.data ? "Fetching activity…" : `${shown.length} ${shown.length === 1 ? "entry" : "entries"}`}>
          {bars}
          {activity.error ? (
            <ErrorBox message={activity.error} onRetry={activity.reload} />
          ) : !activity.data ? (
            <Loading />
          ) : shown.length === 0 ? (
            <Empty title="Nothing recorded" hint="Outcomes, reviews and feedback from the desk show up here." />
          ) : (
            <ul className={cn(GRID, activity.loading && "opacity-60")}>
              {shown.map((a) => (
                <PersonCard
                  key={`${a.type}${a.id}`}
                  color={a.ok === false ? "var(--alert)" : a.ok ? GREEN : MENU}
                  other={a.ok ? MENU : GREEN}
                  mark={TYPES.find((t) => t.key === a.type)!.icon}
                  name={a.trainer_name}
                  line={<span className="truncate">{dateTime(a.at)}{a.by_name ? ` · ${a.by_name}` : ""}</span>}
                  status={a.type === "outcome" ? (a.ok ? "Done" : "Not done") : a.type === "review" ? (a.ok ? "Accepted" : "Sent back") : "Feedback"}
                  statusIcon={a.type === "feedback" ? MessageSquareText : a.ok ? CircleCheck : a.type === "review" ? Undo2 : CircleX}
                >
                  <div className={PANEL}>
                    {a.type !== "feedback" && <p className="break-words font-semibold">{a.title}</p>}
                    {a.detail && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{a.detail}</p>}
                  </div>
                </PersonCard>
              ))}
            </ul>
          )}
        </Section>
      )}
    </>
  );
}
