"use client";

import { useFetch } from "@/hooks/use-fetch";
import type { Page } from "@/lib/api";
import type { ClassSession, TrainerOption } from "@/lib/types";

export function useTrainers(enabled: boolean): TrainerOption[] {
  const t = useFetch<TrainerOption[] | Page<TrainerOption>>(enabled ? "/trainers/" : null);
  return Array.isArray(t.data) ? t.data : (t.data?.results ?? []);
}

/** What a session is called: a template makes classes, one scheduled on its own is an event. */
export const kindOf = (s: { template: number | null }) => (s.template ? "class" : "event");

/** Where a session stands, with the colour and words it wears. */
export function sessionState(s: ClassSession, now = Date.now()) {
  if (s.status === "cancelled") return { key: "cancelled", label: "Cancelled", color: "var(--alert)" } as const;
  if (new Date(s.ends_at).getTime() <= now) return { key: "done", label: "Finished", color: "var(--indigo)" } as const;
  if (new Date(s.starts_at).getTime() <= now) return { key: "live", label: "In progress", color: "var(--info)" } as const;
  if (s.booked_count >= s.capacity) return { key: "full", label: "Full", color: "var(--orange)" } as const;
  const left = Math.max(0, s.capacity - s.booked_count);
  return { key: "open", label: `${left} ${left === 1 ? "seat" : "seats"} left`, color: "var(--success)" } as const;
}
