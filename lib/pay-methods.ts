import { Banknote, Building2, Smartphone, type LucideIcon } from "lucide-react";
import type { Method } from "@/lib/types";

/** How money is taken at the desk, with the icon and colour each way wears. */
export const DESK_METHODS: { key: Method; label: string; icon: LucideIcon; color: string }[] = [
  { key: "cash", label: "Cash", icon: Banknote, color: "var(--success)" },
  { key: "telebirr", label: "Telebirr", icon: Smartphone, color: "var(--info)" },
  { key: "cbe", label: "CBE", icon: Building2, color: "var(--people)" },
];
