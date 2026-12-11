"use client";

import * as React from "react";
import { Pencil, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tint } from "@/components/app/chart-bits";
import { categoryLook } from "@/components/app/cash-out/forms";
import { Pager } from "@/components/app/ui-bits";
import { money } from "@/lib/format";
import type { Expense } from "@/lib/types";

const PAGE = 20;

/** Expenses newest first, under the day they were paid, with that day's total. */
export function ExpenseList({ rows, write, onEdit, onDelete, dayLabel }: { rows: Expense[]; write: boolean; onEdit: (x: Expense) => void; onDelete: (x: Expense) => void; dayLabel: (day: string) => string }) {
  const [page, setPage] = React.useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages);
  const shown = rows.slice((at - 1) * PAGE, at * PAGE);
  const days = [...new Set(shown.map((x) => x.spent_on))];

  return (
    <div className="gym-fade-in space-y-4">
      {days.map((day) => (
        <section key={day}>
          <h3 className="mb-2 flex flex-wrap items-baseline justify-between gap-2 border-b border-dashed pb-1.5 text-sm font-semibold uppercase">
            {dayLabel(day)}
            <span className="tabular-nums text-[var(--tile)]">{money(rows.filter((x) => x.spent_on === day).reduce((n, x) => n + Number(x.amount), 0))}</span>
          </h3>
          <ul className="grid gap-2">
            {shown
              .filter((x) => x.spent_on === day)
              .map((x) => {
                const look = categoryLook(x.category);
                return (
                  <li key={x.id} style={tint(look.color)} className="gym-row flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl p-3">
                    <span className="gym-dot grid size-11 shrink-0 place-items-center rounded-2xl">
                      <look.icon className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{look.label}</p>
                      <p className="break-words text-xs text-muted-foreground">{x.note || "No note"}</p>
                      {x.recorded_by_name && (
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                          <UserRound className="size-3" /> {x.recorded_by_name}
                        </p>
                      )}
                    </div>
                    <p className="whitespace-nowrap font-display text-xl font-semibold tabular-nums text-[var(--tile)]">{money(x.amount)}</p>
                    {write && (
                      <div className="flex gap-1.5 max-sm:w-full">
                        <Button variant="outline" size="sm" className="gym-press h-9 rounded-xl max-sm:flex-1" aria-label={`Edit ${look.label} ${money(x.amount)}`} onClick={() => onEdit(x)}>
                          <Pencil /> <span className="sm:sr-only">Edit</span>
                        </Button>
                        <Button variant="outline" size="sm" className="gym-press h-9 rounded-xl border-alert/40 text-alert hover:bg-alert/10 hover:text-alert max-sm:flex-1" aria-label={`Delete ${look.label} ${money(x.amount)}`} onClick={() => onDelete(x)}>
                          <Trash2 /> <span className="sm:sr-only">Delete</span>
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      {pages > 1 && <Pager page={at} pages={pages} setPage={setPage} count={rows.length} />}
    </div>
  );
}
