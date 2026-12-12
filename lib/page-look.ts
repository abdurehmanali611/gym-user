import {
  BarChart3,
  CalendarDays,
  DoorOpen,
  Dumbbell,
  FileClock,
  HandCoins,
  LayoutDashboard,
  LayoutList,
  LifeBuoy,
  Megaphone, MessageSquareText,
  Settings,
  Timer,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type Look = { icon: LucideIcon; color: string; area: string; loading: string };

// One colour per area, so a page is recognised before its title is read.
const LOOKS: [string, Look][] = [
  ["/dashboard", { icon: LayoutDashboard, color: "var(--primary)", area: "Overview", loading: "Gathering your figures…" }],
  ["/members", { icon: Users, color: "var(--people)", area: "Front desk", loading: "Fetching members…" }],
  ["/payments", { icon: Wallet, color: "var(--money)", area: "Front desk", loading: "Fetching payments…" }],
  ["/cash-out", { icon: HandCoins, color: "var(--alert)", area: "Branch", loading: "Adding up expenses…" }],
  ["/walk-ins", { icon: Timer, color: "var(--info)", area: "Front desk", loading: "Fetching walk-ins…" }],
  ["/trainers", { icon: Dumbbell, color: "var(--orange)", area: "Front desk", loading: "Fetching trainers…" }],
  ["/classes", { icon: CalendarDays, color: "var(--indigo)", area: "Front desk", loading: "Fetching events and classes…" }],
  ["/remarks", { icon: MessageSquareText, color: "#fb7185", area: "Front desk", loading: "Fetching remarks…" }],
  ["/announcements", { icon: Megaphone, color: "var(--pink)", area: "Front desk", loading: "Fetching notices…" }],
  ["/plans", { icon: LayoutList, color: "var(--lime)", area: "Branch", loading: "Fetching plans…" }],
  ["/door", { icon: DoorOpen, color: "#e879f9", area: "Branch", loading: "Checking the door…" }],
  ["/reports", { icon: BarChart3, color: "var(--info)", area: "Branch", loading: "Building your report…" }],
  ["/audit", { icon: FileClock, color: "var(--indigo)", area: "Branch", loading: "Reading the trail…" }],
  ["/settings", { icon: Settings, color: "#60a5fa", area: "Branch", loading: "Fetching settings…" }],
  ["/help", { icon: LifeBuoy, color: "var(--pink)", area: "Platform team", loading: "Opening support…" }],
];

export function pageLook(path: string): Look {
  return LOOKS.find(([p]) => path === p || path.startsWith(p + "/"))?.[1] ?? LOOKS[0][1];
}
