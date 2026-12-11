"use client";

import * as React from "react";
import { Bot, CalendarDays, FilterX, Tag, UserRound, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { actionLabel, ALL_AREAS, areaOf, AREAS, entityLabel, facts, GREEN, MENU, verbColor } from "@/components/app/audit/describe";
import { tint } from "@/components/app/chart-bits";
import { ClassTile } from "@/components/app/classes/tiles";
import { Filter, FILTER_BAR } from "@/components/app/door/shared";
import { Combobox, DatePicker } from "@/components/app/pickers";
import { Section } from "@/components/app/section-kit";
import { Divider, Empty, ErrorBox, Loading, NoAccess, Pager } from "@/components/app/ui-bits";
import { useAll, useFetch, useList } from "@/hooks/use-fetch";
import { useAuth } from "@/lib/auth";
import { date, isoDay, timeOnly } from "@/lib/format";
import type { AuditRow } from "@/lib/types";
import { cn } from "@/lib/utils";

type AuditSummary = { counts: Record<string, number>; actors: string[]; actions: string[] };

export default function AuditPage() {
  const { can } = useAuth();
  return can("audit") ? <Audit /> : <NoAccess />;
}

function Audit() {
  const [picked, setPicked] = React.useState("all");
  const [actor, setActor] = React.useState("");
  const [action, setAction] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  const view = AREAS.find((v) => v.key === picked) ?? ALL_AREAS;
  const area = view.key === "all" ? "" : view.key;
  // A backend without the "system" area reports no total for it, and refuses to be asked for it.
  const [old, setOld] = React.useState(false);
  const split = old && area === "system";
  const list = useTrail(split, { area, actor, action, from, to });
  const summary = useFetch<AuditSummary>("/audit/summary/", { area: split ? "" : area, actor, from, to });
  if (!old && summary.data && summary.data.counts.system === undefined) setOld(true);
  const narrowed = Boolean(actor || action || from || to);
  const raw = summary.data?.counts;
  // A backend without the "system" area still reports the two it is made of.
  const counts: Record<string, number> | undefined = raw && { ...raw, system: raw.system ?? (raw.activity ?? 0) + (raw.setup ?? 0) };

  const people = [{ value: "", label: "Everyone" }, ...(summary.data?.actors ?? []).map((a) => (a ? { value: a, label: a } : { value: "-", label: "System", hint: "Done automatically" }))];
  const actions = (summary.data?.actions ?? []).filter((a) => !split || areaOf(a).key === "system");
  const kinds = [{ value: "", label: "Any action" }, ...actions.map((a) => ({ value: a, label: actionLabel(a) })).sort((a, b) => a.label.localeCompare(b.label))];

  const days: [string, AuditRow[]][] = [];
  for (const r of list.rows) {
    const day = isoDay(new Date(r.created_at));
    const last = days[days.length - 1];
    if (last?.[0] === day) last[1].push(r);
    else days.push([day, [r]]);
  }
  const today = isoDay(new Date());

  function clear() {
    setActor("");
    setAction("");
    setFrom("");
    setTo("");
  }

  return (
    <>
      <h1 className="sr-only">Audit log</h1>
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {AREAS.map((v) => (
          <ClassTile
            key={v.key}
            className="min-h-36"
            view={v}
            count={counts?.[v.key]}
            on={view.key === v.key}
            // A second click on the picked card goes back to everything.
            onPick={() => {
              setPicked(view.key === v.key ? "all" : v.key);
              setAction("");
            }}
          />
        ))}
      </div>

      <Divider />

      <Section
        view={{ ...view, color: GREEN }}
        subtitle={list.loading && !list.data ? "Reading the trail…" : `${list.count.toLocaleString("en-US")} ${list.count === 1 ? "record" : "records"}`}
        tools={
          narrowed && (
            <Button type="button" variant="outline" className="gym-press h-10 rounded-xl" onClick={clear}>
              <FilterX /> Clear filters
            </Button>
          )
        }
      >
        <div className={cn(FILTER_BAR, "sm:grid-cols-2 lg:grid-cols-4")}>
          <Filter icon={UserRound} label="Who">
            <Combobox label="Who" className="h-10 w-full" value={actor} onChange={setActor} options={people} searchPlaceholder="Search people…" />
          </Filter>
          <Filter icon={Zap} label="Action">
            <Combobox label="Action" className="h-10 w-full" value={action} onChange={setAction} options={kinds} searchPlaceholder="Search actions…" />
          </Filter>
          <Filter icon={CalendarDays} label="From">
            <DatePicker label="From" placeholder="Any day" className="h-10 w-full" value={from} onChange={(d) => { setFrom(d); if (to && d > to) setTo(d); }} />
          </Filter>
          <Filter icon={CalendarDays} label="To">
            <DatePicker label="To" placeholder="Any day" className="h-10 w-full" value={to} onChange={(d) => { setTo(d); if (from && d < from) setFrom(d); }} />
          </Filter>
        </div>

        {list.error ? (
          <ErrorBox message={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <Loading />
        ) : list.rows.length === 0 ? (
          <Empty title={narrowed ? "No record matches" : "Nothing recorded yet"} hint={narrowed ? "Change or clear the filters." : "Payments, registrations and changes show up here as staff work."} />
        ) : (
          <>
            <div className={cn("gym-fade-in grid gap-5", list.loading && "opacity-60")}>
              {days.map(([day, rows]) => (
                <div key={day}>
                  <h3 className="mb-3 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    <span className="flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-foreground">
                      <CalendarDays className="size-3.5 text-primary" />
                      {day === today ? "Today · " : ""}
                      {date(day)}
                    </span>
                    <span aria-hidden className="h-px flex-1 bg-linear-to-r from-primary/40 to-transparent" />
                  </h3>
                  <ul className="grid items-start gap-3 md:grid-cols-2">
                    {rows.map((r) => (
                      <Entry key={r.id} row={r} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <Pager page={list.page} pages={list.pages} setPage={list.setPage} count={list.count} />
          </>
        )}
      </Section>
    </>
  );
}

type Filters = { area: string; actor: string; action: string; from: string; to: string };

/** The records to list, a page at a time. With `split`, "system" is read as the two areas it is
    made of, "activity" and "setup", and the two are put together and paged here. */
function useTrail(split: boolean, filters: Filters) {
  const server = useList<AuditRow>(split ? null : "/audit/", filters);
  const activity = useAll<AuditRow>(split ? "/audit/" : null, { ...filters, area: "activity" });
  const setup = useAll<AuditRow>(split ? "/audit/" : null, { ...filters, area: "setup" });
  const sig = JSON.stringify(filters);
  const [at, setAt] = React.useState({ sig, page: 1 });
  if (!split) return server;

  const all = activity.data && setup.data ? [...activity.data, ...setup.data].sort((a, b) => b.created_at.localeCompare(a.created_at)) : null;
  const count = all?.length ?? 0;
  const page = at.sig === sig ? at.page : 1;
  return {
    data: all,
    rows: (all ?? []).slice((page - 1) * 50, page * 50),
    count,
    page,
    pages: Math.max(1, Math.ceil(count / 50)),
    setPage: (n: number) => setAt({ sig, page: n }),
    error: activity.error ?? setup.error,
    loading: activity.loading || setup.loading,
    reload: () => {
      activity.reload();
      setup.reload();
    },
  };
}

function Entry({ row: r }: { row: AuditRow }) {
  const area = areaOf(r.action);
  const about = entityLabel(r);
  const details = facts(r.detail);
  const Who = r.actor_name ? UserRound : Bot;
  const chip = "flex min-w-0 items-center gap-1.5 rounded-full border bg-background/50 px-2.5 py-1 text-xs";
  return (
    <li
      style={{ ...tint(area.color), "--other": area.color === GREEN ? MENU : GREEN } as React.CSSProperties}
      className="gym-lift relative flex h-full min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_40%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]"
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
      <div className="relative flex items-center gap-3.5 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_30%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_26%,var(--card)))] p-3.5">
        <area.icon aria-hidden className="pointer-events-none absolute -bottom-6 right-20 size-20 -rotate-12 text-[var(--other)] opacity-[0.14]" />
        <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,color-mix(in_oklab,var(--tile)_85%,#000),color-mix(in_oklab,var(--tile)_45%,#000))] text-white shadow-[0_14px_26px_-12px_var(--tile)]">
          <area.icon className="size-5.5" />
        </span>
        <div className="relative min-w-0 flex-1">
          <p className="line-clamp-2 break-words font-display text-lg font-semibold uppercase leading-tight tracking-wide">{actionLabel(r.action)}</p>
          <p style={tint(verbColor(r.action))} className="mt-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
            <span aria-hidden className="size-2 shrink-0 rounded-full bg-[var(--tile)]" /> {area.label}
          </p>
        </div>
        <time dateTime={r.created_at} className="relative shrink-0 rounded-xl border bg-background/60 px-2.5 py-1.5 font-display text-lg font-semibold leading-none tabular-nums">
          {timeOnly(r.created_at)}
        </time>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3.5">
        <div className="flex flex-wrap gap-2">
          <span className={chip}>
            <Who className="size-3.5 shrink-0 text-[var(--tile)]" /> <span className="truncate font-semibold">{r.actor_name || "System"}</span>
          </span>
          {about && (
            <span className={chip}>
              <Tag className="size-3.5 shrink-0 text-[var(--other)]" /> <span className="truncate">{about}</span>
            </span>
          )}
        </div>
        {details.length > 0 && (
          <dl className="flex flex-wrap gap-x-4 gap-y-1.5 rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_12%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-3.5 py-2.5 text-xs">
            {details.map((f) => (
              <div key={f.label} className="flex max-w-full gap-1.5">
                <dt className="shrink-0 text-muted-foreground">{f.label}</dt>
                <dd className="min-w-0 break-all font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </li>
  );
}
