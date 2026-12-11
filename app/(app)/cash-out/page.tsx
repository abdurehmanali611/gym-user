"use client";

import * as React from "react";
import { format, parseISO, startOfMonth } from "date-fns";
import { Eye, Plus, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { tint } from "@/components/app/chart-bits";
import { DeleteExpense, ExpenseForm, categoryLook } from "@/components/app/cash-out/forms";
import { ExpenseList } from "@/components/app/cash-out/list";
import { SpendingGroups } from "@/components/app/cash-out/groups";
import { Combobox, DatePicker } from "@/components/app/pickers";
import { SearchBox } from "@/components/app/section-kit";
import { LoadingText } from "@/components/app/loaders";
import { Divider, Empty, ErrorBox, Loading, NoAccess } from "@/components/app/ui-bits";
import { useAll } from "@/hooks/use-fetch";
import { useAuth } from "@/lib/auth";
import { date, isoDay, money } from "@/lib/format";
import { EXPENSE_CATEGORIES, type Expense } from "@/lib/types";
import { cn } from "@/lib/utils";

const sum = (rows: Expense[]) => rows.reduce((n, r) => n + Number(r.amount), 0);

export default function CashOutPage() {
  const { can } = useAuth();
  return can("cashbook", "edit") ? <CashOut /> : <NoAccess />;
}

function CashOut() {
  const { can } = useAuth();
  const write = can("cashbook", "create") && can("cashbook", "edit");
  const now = new Date();
  const today = isoDay(now);

  const [from, setFrom] = React.useState(() => isoDay(startOfMonth(now)));
  const [to, setTo] = React.useState(today);
  const [category, setCategory] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [editing, setEditing] = React.useState<Expense | "new" | null>(null);
  const [deleting, setDeleting] = React.useState<Expense | null>(null);

  const list = useAll<Expense>("/expenses/", { from, to });
  const changed = () => list.reload();

  const all = list.data ?? [];
  const needle = query.trim().toLowerCase();
  const rows = all.filter(
    (x) => (!category || x.category === category) && (!needle || `${categoryLook(x.category).label} ${x.note} ${x.recorded_by_name ?? ""}`.toLowerCase().includes(needle)),
  );

  return (
    <>
      <h1 className="sr-only">Cash out</h1>
      <SpendingGroups rows={list.data} />

      <Divider />

      <section className="gym-chart gym-fade-in min-w-0 p-4 sm:p-5" style={tint("var(--page, var(--alert))")}>
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="gym-tile-icon grid size-12 shrink-0 place-items-center rounded-2xl">
              <ReceiptText className="size-6" />
            </span>
            <div className="min-w-0">
              <h2 className="text-2xl font-semibold uppercase leading-none">Expenses</h2>
              <p className="mt-1.5 text-xs text-muted-foreground" aria-live="polite">
                {list.data ? (
                  <>
                    {rows.length} {rows.length === 1 ? "entry" : "entries"} · <b className="text-sm tabular-nums text-[var(--tile)]">{money(sum(rows))}</b>
                  </>
                ) : (
                  <LoadingText>Adding up expenses…</LoadingText>
                )}
              </p>
            </div>
          </div>
          {write ? (
            <Button className="gym-press group h-12 gap-2.5 rounded-2xl py-0 pl-2 pr-5 text-base font-bold max-sm:w-full" onClick={() => setEditing("new")}>
              <span className="grid size-8 place-items-center rounded-xl bg-black/15 transition-transform duration-300 group-hover:rotate-90 motion-reduce:transform-none">
                <Plus className="size-5" />
              </span>
              Record expense
            </Button>
          ) : (
            <span className="flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
              <Eye className="size-3.5" /> View only
            </span>
          )}
        </header>

        {/* Which dates, then what to find in them. */}
        <div className="my-4 space-y-3 rounded-2xl border bg-background/45 p-3">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-between">
            <DatePicker
              label="From"
              prefix="From"
              value={from}
              className="h-10"
              onChange={(d) => {
                setFrom(d);
                if (d > to) setTo(d);
              }}
            />
            <DatePicker label="To" prefix="To" value={to} min={from} className="h-10" onChange={setTo} />
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_14rem] sm:[&>:first-child]:w-full">
            <SearchBox label="Search expenses" placeholder="Search note or person" value={query} onChange={setQuery} />
            <Combobox
              label="Category"
              value={category}
              onChange={setCategory}
              options={[{ value: "", label: "All categories" }, ...EXPENSE_CATEGORIES.map((c) => ({ value: c, label: categoryLook(c).label }))]}
              searchPlaceholder="Search categories…"
              className="h-10"
            />
          </div>
        </div>

        {list.error ? (
          <ErrorBox message={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty
            title={all.length ? "Nothing matches" : "No expenses in these dates"}
            hint={all.length ? "Try another category or search." : `Nothing was recorded from ${date(from)} to ${date(to)}.`}
          />
        ) : (
          <div className={cn("transition-opacity", list.loading && "opacity-60")}>
            <ExpenseList key={`${from}|${to}|${category}|${needle}`} rows={rows} write={write} onEdit={setEditing} onDelete={setDeleting} dayLabel={(d) => format(parseISO(d), "EEEE d MMMM yyyy")} />
          </div>
        )}
      </section>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <ExpenseForm expense={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={changed} />}
      </Dialog>
      <Dialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)}>
        {deleting && <DeleteExpense expense={deleting} onClose={() => setDeleting(null)} onDeleted={changed} />}
      </Dialog>
    </>
  );
}
