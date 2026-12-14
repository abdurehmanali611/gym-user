// What the branch manager pays Apex: from the top bar in the last thirty days before a fee is due (seven before a
// free trial ends) and in the grace days after it, or from /renew once the branch is locked and sign-in is refused.
import type { PayMethod } from "@/lib/gym-signup";

export type RenewalState = {
  tenant_name: string;
  locked: boolean;
  /** Something is owed soon, overdue, or waiting for Apex. */
  show: boolean;
  days_left: number | null;
  due_date: string | null;
  /** The first day the branch is locked if nothing is paid. */
  lock_date?: string | null;
  amount: string;
  items: { id: number; kind: "setup" | "yearly"; amount: string; status: string; period_start: string | null; period_end: string | null }[];
  pending: { method: string; reference: string; amount: string; submitted_at: string } | null;
  rejected_note: string | null;
  /** The deadline is the end of a free trial. */
  trial: boolean;
};

/** What is being asked for, in words. */
export function feeName(state: RenewalState) {
  const kinds = new Set(state.items.map((i) => i.kind));
  return kinds.size > 1 ? "setup and yearly fees" : kinds.has("setup") ? "setup fee" : "yearly fee";
}

export type Transfer = { method: PayMethod; reference: string; amount: string };

const KEY = "gu_renewal";
/** Handed out by a refused sign-in; it can only read what is owed and send a reference. */
export const renewalToken = {
  get: () => (typeof window === "undefined" ? null : sessionStorage.getItem(KEY)),
  set: (token: string) => sessionStorage.setItem(KEY, token),
  clear: () => sessionStorage.removeItem(KEY),
};
