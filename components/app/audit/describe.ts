import { Activity, Settings2, UsersRound, Wallet, type LucideIcon } from "lucide-react";
import type { View } from "@/components/app/section-kit";
import { money, titleCase } from "@/lib/format";
import type { AuditRow } from "@/lib/types";

// Green and the colour of the Audit log menu button.
export const GREEN = "var(--primary)";
export const MENU = "var(--page, var(--indigo))";

/** The areas the trail is narrowed to (`AUDIT_AREAS` in the backend). */
export const AREAS: View[] = [
  { key: "people", label: "People", hint: "Members, staff, trainers", icon: UsersRound, color: GREEN },
  { key: "money", label: "Money", hint: "Payments and cash", icon: Wallet, color: MENU },
  { key: "system", label: "System", hint: "Schedule, news, door, branch", icon: Settings2, color: GREEN },
];

/** What the list shows while none of the three is picked. */
export const ALL_AREAS: View = { key: "all", label: "All activity", hint: "Every record", icon: Activity, color: GREEN };

const THINGS: Record<string, string[]> = {
  people: ["member", "staff", "freelancer", "freelance_client", "owner", "owner_group", "lead", "link", "link_event", "class_booking", "workout_plan", "feedback", "session_outcome", "review", "trainer_feedback"],
  money: ["payment", "walkin", "expense", "cash_closing", "apex_payment", "bank_account", "instruction"],
};

export function areaOf(action: string): View {
  const thing = action.split(".")[0];
  const key = Object.keys(THINGS).find((k) => THINGS[k].includes(thing)) ?? "system";
  return AREAS.find((a) => a.key === key)!;
}

const ACTIONS: Record<string, string> = {
  "walkin.recorded": "Walk-in recorded",
  "walkin.updated": "Walk-in corrected",
  "walkin.deleted": "Walk-in deleted",
  "instruction.created": "Payment plan set",
  "instruction.updated": "Payment plan changed",
  "class_session.attendance": "Attendance marked",
  "class_session.created": "Event created",
  "class_session.updated": "Event updated",
  "class_session.merged": "Events merged",
  "class_session.deleted": "Event or class deleted",
  "class_session.cancelled": "Event or class cancelled",
  "class_session.trainers_assigned": "Trainers assigned",
  "session_outcome.marked": "Outcome marked",
  "review.accepted": "Trainer's work accepted",
  "review.sent_back": "Trainer's work sent back",
  "trainer_feedback.created": "Feedback to trainer",
  "link_event.dead_lettered": "Trainer system update not delivered",
  "link.reconciled": "Trainer system link checked",
  "freelance_client.synced": "Trainer's client synced",
  "freelancer.accepted": "Freelance trainer accepted",
  "freelancer.claimed": "Freelance trainer claimed",
  "freelancer.deleted": "Freelance trainer deleted",
  "bank_account.deleted": "Bank account deleted",
  "freelancer.frozen": "Freelance trainer frozen",
  "freelancer.reactivated": "Freelance trainer reactivated",
  "freelancer.registered": "Freelance trainer registered",
  "freelancer.removed": "Freelance trainer removed",
  "freelancer.updated": "Freelance trainer updated",
  "door_device.token_rotated": "Door device token renewed",
  "owner.password_reset": "Owner password reset",
};

export const actionLabel = (a: string) => ACTIONS[a] ?? titleCase(a);

const ENTITIES: Record<string, string> = { walkin: "Walk-in", class_session: "Event or class", user: "Staff account", freelancer: "Freelance trainer" };

export const entityLabel = (r: AuditRow) => (r.entity ? `${ENTITIES[r.entity] ?? titleCase(r.entity)}${r.entity_id ? ` #${r.entity_id}` : ""}` : "");

/** Good news, bad news or neither, read from the verb. */
export function verbColor(action: string): string {
  const verb = action.split(".")[1] ?? "";
  if (/reject|delete|remove|cancel|lock$|^locked|dead/.test(verb)) return "var(--alert)";
  if (/approve|create|register|record|accept|convert/.test(verb)) return "var(--success)";
  return "var(--info)";
}

const NAMES: Record<string, string> = { cbe: "CBE", telebirr: "Telebirr" };
const word = (v: string) => NAMES[v] ?? titleCase(v);
const KEYS: Record<string, string> = { amount: "Amount", reference: "Reference", note: "Note", subject: "For", customized: "Custom amount" };
const IDS = new Set(["member", "trainer", "client", "plan", "branch", "tenant", "user", "session"]);
const CODES = new Set(["method", "role", "subject", "status", "bank", "result", "category", "audience"]);
const MONEY = new Set(["amount", "total"]);

export type Fact = { label: string; value: string };

/** The stored detail of a record as short label and value pairs. */
export function facts(detail: unknown): Fact[] {
  if (!detail) return [];
  if (typeof detail !== "object") return [{ label: "Detail", value: String(detail) }];
  const d = { ...(detail as Record<string, unknown>) };
  const out: Fact[] = [];
  if (d.old !== undefined && d.new !== undefined) {
    out.push({ label: "Changed", value: `${word(String(d.old))} → ${word(String(d.new))}` });
    delete d.old;
    delete d.new;
  }
  for (const [key, raw] of Object.entries(d)) {
    if (raw === null || raw === undefined || raw === "" || raw === "None" || (key === "customized" && !raw)) continue;
    const label = KEYS[key] ?? titleCase(key);
    let value: string;
    if (typeof raw === "boolean") value = raw ? "Yes" : "No";
    else if (MONEY.has(key)) value = money(String(raw));
    else if (IDS.has(key) && /^\d+$/.test(String(raw))) value = `#${raw}`;
    else if (CODES.has(key)) value = word(String(raw));
    else if (typeof raw === "object") value = Array.isArray(raw) ? raw.join(", ") : JSON.stringify(raw);
    else value = String(raw);
    out.push({ label, value });
  }
  return out;
}
