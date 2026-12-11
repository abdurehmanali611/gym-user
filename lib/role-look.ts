import { ConciergeBell, Dumbbell, ShieldCheck, type LucideIcon } from "lucide-react";

/** The icon and colour each staff role is shown with. */
export const ROLE_LOOK: Record<string, { icon: LucideIcon; color: string }> = {
  manager: { icon: ShieldCheck, color: "var(--primary)" },
  receptionist: { icon: ConciergeBell, color: "var(--info)" },
  employee_trainer: { icon: Dumbbell, color: "var(--orange)" },
};
export const roleLook = (role: string) => ROLE_LOOK[role] ?? { icon: ShieldCheck, color: "var(--indigo)" };
