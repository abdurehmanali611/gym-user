import { ConciergeBell, Dumbbell, ShieldCheck, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import { titleCase } from "@/lib/format";
import type { DoorDevice } from "@/lib/types";
import { cn } from "@/lib/utils";

// Green and the Door's own orchid.
export const GREEN = "var(--primary)";
export const MENU = "var(--page, #e879f9)";

/** The tinted strip that holds a list's filters. */
export const FILTER_BAR =
  "mb-5 grid gap-3 rounded-2xl border border-primary/20 bg-[linear-gradient(110deg,color-mix(in_oklab,var(--primary)_10%,transparent),color-mix(in_oklab,var(--page,#e879f9)_10%,transparent))] p-3 sm:p-4";

/** One control of the filter bar under its name. */
export function Filter({ icon: Icon, label, className, children }: { icon: LucideIcon; label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span aria-hidden className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        <Icon className="size-3.5 text-primary" /> {label}
      </span>
      {children}
    </div>
  );
}

export const PERSON: Record<string, { label: string; icon: LucideIcon; color: string }> = {
  member: { label: "Member", icon: UserRound, color: "var(--people)" },
  freelance_trainer: { label: "Freelance trainer", icon: Dumbbell, color: "var(--orange)" },
  freelance_client: { label: "Trainer's client", icon: UsersRound, color: "var(--pink)" },
  employee_trainer: { label: "Employee trainer", icon: Dumbbell, color: "var(--success)" },
  receptionist: { label: "Receptionist", icon: ConciergeBell, color: "var(--info)" },
  manager: { label: "Manager", icon: ShieldCheck, color: "var(--indigo)" },
};

export const personLook = (type: string) => PERSON[type] ?? { label: type ? titleCase(type) : "Not registered", icon: UserRound, color: "var(--indigo)" };

const REASON: Record<string, string> = {
  payment_overdue: "Payment overdue",
  no_payment_plan: "No payment plan",
  deleted: "Deleted",
  inactive: "Inactive or frozen",
  not_linked: "Trainer not linked",
  trainer_not_linked: "Trainer not linked",
  no_consent: "No biometric consent",
};
export const reasonLabel = (r: string) => (r ? (REASON[r] ?? titleCase(r)) : "");

/** The bridge calls in every half minute or so; after this long without a call it is not there. */
const ONLINE_MS = 3 * 60 * 1000;

export type DeviceState = "online" | "offline" | "never" | "off";

export function deviceState(d: DoorDevice): DeviceState {
  if (!d.is_active) return "off";
  if (!d.last_seen_at) return "never";
  return Date.now() - new Date(d.last_seen_at).getTime() < ONLINE_MS ? "online" : "offline";
}

export type Brand = "zkteco" | "hikvision" | "other";

export const brandOf = (vendor: string): Brand => (/zk/i.test(vendor) ? "zkteco" : /hik/i.test(vendor) ? "hikvision" : "other");

export const BRANDS: Record<Brand, { label: string; hint: string; color: string; env: string[] }> = {
  zkteco: {
    label: "ZKTeco",
    hint: "Port 4370",
    color: "var(--success)",
    env: ["BRIDGE_ADAPTER=zkteco", "ZK_HOST=192.168.x.x", "ZK_PASSWORD=0", "ZK_TIMEZONE_OFFSET_MINUTES=180"],
  },
  hikvision: {
    label: "Hikvision",
    hint: "ISAPI over HTTP",
    color: "var(--alert)",
    env: ["BRIDGE_ADAPTER=hikvision", "HIK_HOST=192.168.x.x", "HIK_USERNAME=admin", "HIK_PASSWORD=<terminal password>", "HIK_TIMEZONE_OFFSET_MINUTES=180"],
  },
  other: { label: "Other", hint: "No adapter yet", color: "var(--indigo)", env: [] },
};
