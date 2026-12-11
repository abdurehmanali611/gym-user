"use client";

import { Dumbbell, TrendingUp } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card } from "@/components/app/chart-bits";
import { Empty, ErrorBox, Loading, Tone } from "@/components/app/ui-bits";
import { useFetch } from "@/hooks/use-fetch";
import type { Page } from "@/lib/api";
import { date } from "@/lib/format";
import type { Progress, WorkoutPlan } from "@/lib/types";

const rows = <T,>(d: Page<T> | T[] | null): T[] => (Array.isArray(d) ? d : (d?.results ?? []));

/* Read-only here: trainers write plans and log progress in the trainer app. */

/** Long lists scroll inside their card, with no scrollbar drawn. */
const SCROLL = "overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/* ---------------- Workout plans ---------------- */

export function WorkoutPlans({ memberId }: { memberId: number }) {
  const list = useFetch<Page<WorkoutPlan> | WorkoutPlan[]>("/workout-plans/", { member: memberId });
  const plans = rows(list.data);

  return (
    <Card
      title="Workout plans"
      icon={Dumbbell}
      color="var(--pink)"
    >
      <div>
      {list.loading && !list.data ? (
        <Loading />
      ) : list.error ? (
        <ErrorBox message={list.error} onRetry={list.reload} />
      ) : plans.length === 0 ? (
        <Empty title="No workout plans" hint="No plan has been written for this member yet." />
      ) : (
        <div tabIndex={0} role="region" aria-label="Workout plans list" className={`grid max-h-[26rem] gap-3 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring ${SCROLL}`}>
          {plans.map((p) => (
            <article key={p.id} className="gym-row rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold uppercase">{p.title}</h3>
                <Tone tone={p.is_active ? "success" : "muted"}>{p.is_active ? "Active" : "Archived"}</Tone>
              </div>
              {p.notes && <p className="mt-1 text-sm text-muted-foreground">{p.notes}</p>}
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {p.days.map((d, i) => (
                  <div key={i} className="rounded-md bg-muted p-3 text-sm">
                    <p className="font-medium">
                      {d.day ? `${d.day} · ` : ""}
                      {d.name}
                    </p>
                    <ul className="mt-1 space-y-0.5 text-muted-foreground">
                      {d.exercises.map((x, j) => (
                        <li key={j}>
                          {x.name}
                          {x.sets || x.reps ? ` — ${x.sets ?? "?"}×${x.reps ?? "?"}` : ""}
                          {x.rest_seconds ? ` · rest ${x.rest_seconds}s` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
      </div>
    </Card>
  );
}

/* ---------------- Progress ---------------- */

export function ProgressLog({ memberId }: { memberId: number }) {
  const list = useFetch<Page<Progress> | Progress[]>("/progress/", { member: memberId });
  const entries = rows(list.data);
  return (
    <Card
      title="Progress"
      icon={TrendingUp}
      color="var(--success)"
    >
      <div>
      {list.loading && !list.data ? (
        <Loading />
      ) : list.error ? (
        <ErrorBox message={list.error} onRetry={list.reload} />
      ) : entries.length === 0 ? (
        <Empty title="No progress logged" hint="Entries the trainer records show up here." />
      ) : (
        <div className="gym-report-table overflow-hidden rounded-2xl border **:data-[slot=table-container]:max-h-[22rem] **:data-[slot=table-container]:overscroll-contain **:data-[slot=table-container]:[scrollbar-width:none]">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Weight</TableHead>
                <TableHead>Body fat</TableHead>
                <TableHead>Measurements</TableHead>
                <TableHead>Note</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{date(p.date)}</TableCell>
                  <TableCell>{p.weight ? `${Number(p.weight)} kg` : "—"}</TableCell>
                  <TableCell>{p.body_fat ? `${Number(p.body_fat)}%` : "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {p.measurements && Object.keys(p.measurements).length
                      ? Object.entries(p.measurements)
                          .map(([k, v]) => `${k} ${v}`)
                          .join(", ")
                      : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.note || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      </div>
    </Card>
  );
}

