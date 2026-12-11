import { format, formatDistanceToNowStrict, parseISO } from "date-fns";

export function money(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  return `ETB ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function date(v: string | null | undefined): string {
  if (!v) return "—";
  try {
    return format(parseISO(v), "d MMM yyyy");
  } catch {
    return v;
  }
}

export function dateTime(v: string | null | undefined): string {
  if (!v) return "—";
  try {
    return format(parseISO(v), "d MMM yyyy, HH:mm");
  } catch {
    return v;
  }
}

export function ago(v: string | null | undefined): string {
  if (!v) return "Never";
  try {
    return formatDistanceToNowStrict(parseISO(v), { addSuffix: true });
  } catch {
    return v;
  }
}

export function isoDay(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

export function titleCase(s: string): string {
  const t = s.replace(/[_.]/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function countdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function timeOnly(v: string | null | undefined): string {
  if (!v) return "—";
  try {
    return format(parseISO(v), "HH:mm");
  } catch {
    return v;
  }
}

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
