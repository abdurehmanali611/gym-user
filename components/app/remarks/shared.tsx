"use client";

import { addDays } from "date-fns";
import { CalendarDays, Dumbbell, Search } from "lucide-react";
import { Filter, FILTER_BAR } from "@/components/app/door/shared";
import { Combobox, DatePicker } from "@/components/app/pickers";
import { SearchBox } from "@/components/app/section-kit";
import { useFetch } from "@/hooks/use-fetch";
import { isoDay } from "@/lib/format";
import type { TrainerOption } from "@/lib/types";
import { cn } from "@/lib/utils";

// Green and the colour of the Remark menu button.
export const GREEN = "var(--primary)";
export const MENU = "var(--page, #fb7185)";

export type OutcomeRow = {
  session: number;
  name: string;
  kind: "event" | "class";
  starts_at: string;
  ends_at: string;
  room: string;
  trainers: { id: number; name: string }[];
  outcome: null | { id: number; done: boolean; reason: string; marked_by_name: string | null; marked_at: string; acknowledged_at: string | null };
};
export type Outcomes = { summary: { pending: number; done: number; not_done: number }; results: OutcomeRow[] };

export type ReviewKind = "plan" | "progress";
export type ReviewStatus = "pending" | "accepted" | "sent_back";
export type PlanDay = { day?: string; name?: string; exercises?: { name: string; sets?: number | string; reps?: number | string; note?: string }[] };
export type ReviewRow = {
  kind: ReviewKind;
  id: number;
  trainer: number;
  trainer_name: string;
  member_name: string;
  title: string;
  date: string;
  status: ReviewStatus;
  comment: string;
  reviewed_by_name: string | null;
  content: { notes?: string; days?: PlanDay[]; weight?: string | null; body_fat?: string | null; measurements?: Record<string, number>; note?: string };
};
export type Reviews = { summary: Record<ReviewStatus, number>; count: number; page: number; page_size: number; results: ReviewRow[] };

export type FeedbackRow = { id: number; trainer: number; trainer_name: string; message: string; author_name: string | null; created_at: string; acknowledged_at: string | null };
export type FeedbackList = { count: number; results: FeedbackRow[] };

export type Range = { from: string; to: string };
export const lastDays = (n: number): Range => ({ from: isoDay(addDays(new Date(), -n)), to: isoDay(new Date()) });

export const STATUS_LABEL: Record<ReviewStatus, string> = { pending: "Pending", accepted: "Accepted", sent_back: "Sent back" };

/** The branch's employee trainers, as choices. */
export function useTrainerOptions(all = "All trainers") {
  const t = useFetch<TrainerOption[]>("/trainers/");
  return [{ value: "", label: all }, ...(Array.isArray(t.data) ? t.data : []).map((x) => ({ value: String(x.id), label: x.name }))];
}

export function TrainerFilter({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <Filter icon={Dumbbell} label="Trainer">
      <Combobox label="Trainer" className="h-10 w-full" value={value} onChange={onChange} options={options} searchPlaceholder="Search trainers…" />
    </Filter>
  );
}

export function DateFilters({ range, setRange }: { range: Range; setRange: (r: Range) => void }) {
  return (
    <>
      <Filter icon={CalendarDays} label="From">
        <DatePicker label="From" className="h-10 w-full" value={range.from} max={range.to} onChange={(from) => setRange({ ...range, from })} />
      </Filter>
      <Filter icon={CalendarDays} label="To">
        <DatePicker label="To" className="h-10 w-full" value={range.to} min={range.from} onChange={(to) => setRange({ ...range, to })} />
      </Filter>
    </>
  );
}

export function SearchFilter({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <Filter icon={Search} label="Search" className="[&>div]:w-full sm:[&>div]:w-full">
      <SearchBox label="Search" placeholder={placeholder} value={value} onChange={onChange} />
    </Filter>
  );
}

export function FilterBar({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn(FILTER_BAR, className ?? "sm:grid-cols-3")}>{children}</div>;
}
