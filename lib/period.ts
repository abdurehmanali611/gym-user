import {
  addMonths,
  eachDayOfInterval,
  eachMonthOfInterval,
  eachWeekOfInterval,
  endOfMonth,
  endOfQuarter,
  endOfYear,
  format,
  max,
  startOfDay,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
  subDays,
} from "date-fns";

export type Period = "day" | "month" | "quarter" | "half" | "year";

export const PERIODS: { key: Period; label: string; hint: string }[] = [
  { key: "day", label: "Daily", hint: "One day" },
  { key: "month", label: "Monthly", hint: "One calendar month" },
  { key: "quarter", label: "Quarterly", hint: "Three months" },
  { key: "half", label: "Half a year", hint: "Six months" },
  { key: "year", label: "Yearly", hint: "January to December" },
];

const halfStart = (d: Date) => new Date(d.getFullYear(), d.getMonth() < 6 ? 0 : 6, 1);

/** The whole period that holds the picked date, cut off at today: nothing is reported from the future. */
export function periodRange(period: Period, anchor: Date) {
  const [from, end] = {
    day: () => [startOfDay(anchor), startOfDay(anchor)],
    month: () => [startOfMonth(anchor), endOfMonth(anchor)],
    quarter: () => [startOfQuarter(anchor), endOfQuarter(anchor)],
    half: () => [halfStart(anchor), endOfMonth(addMonths(halfStart(anchor), 5))],
    year: () => [startOfYear(anchor), endOfYear(anchor)],
  }[period]();
  const today = startOfDay(new Date());
  return { from, to: end > today ? max([today, from]) : startOfDay(end) };
}

export function periodTitle(period: Period, anchor: Date) {
  const y = anchor.getFullYear();
  if (period === "day") return format(anchor, "EEE d MMM yyyy");
  if (period === "month") return format(anchor, "MMMM yyyy");
  if (period === "quarter") {
    const s = startOfQuarter(anchor);
    return `Q${Math.floor(s.getMonth() / 3) + 1} ${y} · ${format(s, "MMM")} – ${format(addMonths(s, 2), "MMM")}`;
  }
  if (period === "half") return `${anchor.getMonth() < 6 ? "Jan – Jun" : "Jul – Dec"} ${y}`;
  return `Year ${y}`;
}

export type Bucket = { key: string; label: string };

/** Chart columns for a period: days in a month, weeks in a quarter, months beyond that.
 *  A single day is shown against the six days before it. */
export function buckets(period: Period, from: Date, to: Date): { unit: string; list: Bucket[]; keyOf: (d: Date) => string } {
  const day = (d: Date) => format(d, "yyyy-MM-dd");
  if (period === "day") return { unit: "day", keyOf: day, list: eachDayOfInterval({ start: subDays(from, 6), end: from }).map((d) => ({ key: day(d), label: format(d, "EEE d") })) };
  if (period === "month") return { unit: "day", keyOf: day, list: eachDayOfInterval({ start: from, end: to }).map((d) => ({ key: day(d), label: format(d, "d MMM") })) };
  if (period === "quarter") {
    const week = (d: Date) => day(startOfWeek(d, { weekStartsOn: 1 }));
    return {
      unit: "week",
      keyOf: week,
      list: eachWeekOfInterval({ start: from, end: to }, { weekStartsOn: 1 }).map((d) => ({ key: day(d), label: format(max([d, from]), "d MMM") })),
    };
  }
  const month = (d: Date) => format(d, "yyyy-MM");
  return { unit: "month", keyOf: month, list: eachMonthOfInterval({ start: from, end: to }).map((d) => ({ key: month(d), label: format(d, "MMM") })) };
}
