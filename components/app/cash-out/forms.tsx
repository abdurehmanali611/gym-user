"use client";

import * as React from "react";
import { Banknote, Home, Megaphone, Package, Pencil, Plug, Plus, ShoppingBag, Trash2, Users, Wrench, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Combobox, DatePicker } from "@/components/app/pickers";
import { DialogBody, FormButtons, FormError } from "@/components/app/section-kit";
import { FormRow } from "@/components/app/ui-bits";
import { Spin } from "@/components/app/loaders";
import { api, errMsg } from "@/lib/api";
import { fieldErrors } from "@/lib/errors";
import { date, isoDay, money } from "@/lib/format";
import { EXPENSE_CATEGORIES, type Expense } from "@/lib/types";

export const CATEGORY: Record<Expense["category"], { label: string; icon: LucideIcon; color: string }> = {
  rent: { label: "Rent", icon: Home, color: "var(--people)" },
  utilities: { label: "Utilities", icon: Plug, color: "var(--info)" },
  salary: { label: "Salaries", icon: Users, color: "var(--success)" },
  equipment: { label: "Equipment", icon: Package, color: "var(--orange)" },
  supplies: { label: "Supplies", icon: ShoppingBag, color: "var(--primary)" },
  maintenance: { label: "Maintenance", icon: Wrench, color: "var(--money)" },
  marketing: { label: "Marketing", icon: Megaphone, color: "var(--pink)" },
  other: { label: "Other", icon: Banknote, color: "var(--indigo)" },
};
export const categoryLook = (c: Expense["category"]) => CATEGORY[c] ?? CATEGORY.other;

export function ExpenseForm({ expense, onClose, onSaved }: { expense: Expense | null; onClose: () => void; onSaved: () => void }) {
  const [category, setCategory] = React.useState<string>(expense?.category ?? "rent");
  const [amount, setAmount] = React.useState(expense?.amount ?? "");
  const [spent, setSpent] = React.useState(expense?.spent_on ?? isoDay(new Date()));
  const [note, setNote] = React.useState(expense?.note ?? "");
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    const body = { category, amount, note: note.trim(), spent_on: spent };
    try {
      if (expense) await api(`/expenses/${expense.id}/`, { method: "PATCH", body });
      else await api("/expenses/", { method: "POST", body });
      toast.success(expense ? "Expense saved." : "Expense recorded.");
      onSaved();
      onClose();
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      setError(fields.category || fields.amount || fields.spent_on || fields.note ? null : errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogBody icon={expense ? Pencil : Plus} color="var(--alert)" title={expense ? "Edit expense" : "Record expense"} description="It is taken from the revenue of the day it was paid.">
      <form onSubmit={save} className="grid gap-4">
        <FormRow label="Amount (ETB)" htmlFor="ex-amount" error={errors.amount}>
          <Input id="ex-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" className="h-14 rounded-xl font-mono text-2xl font-semibold tracking-wide md:text-2xl" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </FormRow>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormRow label="Category" htmlFor="ex-category" error={errors.category}>
            <Combobox id="ex-category" label="Category" value={category} onChange={setCategory} options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: categoryLook(c).label }))} searchPlaceholder="Search categories…" />
          </FormRow>
          <FormRow label="Date paid" htmlFor="ex-date" error={errors.spent_on}>
            <DatePicker id="ex-date" label="Date paid" value={spent} onChange={setSpent} className="w-full" />
          </FormRow>
        </div>
        <FormRow label="Note (optional)" htmlFor="ex-note" error={errors.note}>
          <Input id="ex-note" maxLength={240} placeholder="What was it for?" className="h-11 rounded-xl" value={note} onChange={(e) => setNote(e.target.value)} />
        </FormRow>
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label={expense ? "Save changes" : "Record"} />
      </form>
    </DialogBody>
  );
}

export function DeleteExpense({ expense, onClose, onDeleted }: { expense: Expense; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await api(`/expenses/${expense.id}/`, { method: "DELETE" });
      toast.success("Expense deleted.");
      onDeleted();
      onClose();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogBody icon={Trash2} color="var(--alert)" title="Delete expense" description="It leaves the books and the reports for good.">
      <p className="rounded-2xl border bg-muted/30 px-4 py-3">
        <span className="block font-display text-2xl font-semibold tabular-nums">{money(expense.amount)}</span>
        <span className="text-sm text-muted-foreground">
          {categoryLook(expense.category).label} · {date(expense.spent_on)}
          {expense.note && ` · ${expense.note}`}
        </span>
      </p>
      <FormError message={error} />
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={onClose}>
          Cancel
        </Button>
        <Button type="button" variant="destructive" className="gym-press h-11 rounded-xl font-semibold" disabled={busy} onClick={remove}>
          {busy ? <Spin /> : <Trash2 />} {busy ? "Deleting…" : "Delete"}
        </Button>
      </div>
    </DialogBody>
  );
}
