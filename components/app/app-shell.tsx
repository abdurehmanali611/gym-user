"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  DoorOpen,
  Dumbbell,
  FileClock,
  HandCoins,
  LayoutDashboard,
  LayoutList,
  LogOut,
  Settings,
  Timer,
  Users,
  Wallet,
  BarChart3,
  CalendarDays,
  Megaphone, MessageSquareText,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";
import { LockedScreen } from "@/components/app/locked-screen";
import { GymLogo, gymNames, TopBar } from "@/components/app/top-bar";
import { ScreenLoading } from "@/components/app/loaders";
import { useAuth } from "@/lib/auth";
import { titleCase } from "@/lib/format";
import { pageLook } from "@/lib/page-look";
import { roleLook } from "@/lib/role-look";

type NavItem = { href: string; label: string; icon: LucideIcon; module: string; action?: string };

// Every item is shown only when `user.permissions` grants it.
const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Front desk",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard, module: "" },
      { href: "/reports", label: "Reports", icon: BarChart3, module: "reports" },
      { href: "/members", label: "Members", icon: Users, module: "members" },
      { href: "/payments", label: "Payments", icon: Wallet, module: "payments" },
      { href: "/cash-out", label: "Cash out", icon: HandCoins, module: "cashbook", action: "edit" },
      { href: "/walk-ins", label: "Walk-ins", icon: Timer, module: "walkins" },
      { href: "/trainers", label: "Trainers", icon: Dumbbell, module: "freelancers" },
      { href: "/classes", label: "Events & Classes", icon: CalendarDays, module: "classes" },
      { href: "/remarks", label: "Remark", icon: MessageSquareText, module: "remarks" },
      { href: "/announcements", label: "Announcements", icon: Megaphone, module: "announcements" },
    ],
  },
  {
    group: "Branch",
    items: [
      { href: "/plans", label: "Plans", icon: LayoutList, module: "plans" },
      { href: "/door", label: "Door", icon: DoorOpen, module: "door" },
      { href: "/audit", label: "Audit log", icon: FileClock, module: "audit" },
      { href: "/settings", label: "Settings", icon: Settings, module: "settings" },
    ],
  },
];

export function navFor(can: (m: string, a?: string) => boolean) {
  return NAV.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.module || can(i.module, i.action ?? "view")),
  })).filter((g) => g.items.length);
}

function isActive(path: string, href: string) {
  return path === href || path.startsWith(href + "/");
}

/** The menu links. On a phone the sidebar covers the page, so picking one puts it away. */
function NavMenu({ items, path }: { items: NavItem[]; path: string }) {
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenu className="gap-1">
      {items.map((i) => (
        <SidebarMenuItem key={i.href} style={{ "--tile": pageLook(i.href).color } as React.CSSProperties}>
          <SidebarMenuButton asChild isActive={isActive(path, i.href)} tooltip={i.label} className="h-10 gap-3 rounded-xl px-2 text-[13.5px] group-data-[collapsible=icon]:p-0.5!">
            <Link href={i.href} onClick={() => setOpenMobile(false)}>
              <span className="gym-dot grid size-7 shrink-0 place-items-center rounded-lg">
                <i.icon />
              </span>
              <span className="truncate">{i.label}</span>
              {isActive(path, i.href) && <i aria-hidden className="ml-auto size-1.5 shrink-0 rounded-full bg-[var(--tile)] group-data-[collapsible=icon]:hidden" />}
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, locked, logout, can, reload } = useAuth();
  const path = usePathname();
  const router = useRouter();
  // Bumped by the refresh button: the page below is rebuilt and fetches its data again.
  const [refreshKey, setRefreshKey] = React.useState(0);

  React.useEffect(() => {
    if (!loading && !user) router.replace("/");
  }, [loading, user, router]);

  // The signed-in app takes the sign-in page's look. Marked on <body> because
  // dialogs render outside this tree.
  const signedIn = Boolean(user);
  React.useEffect(() => {
    if (!signedIn) return;
    document.body.dataset.portal = "app";
    return () => {
      delete document.body.dataset.portal;
    };
  }, [signedIn]);

  if (loading || !user) return <ScreenLoading label="Opening your workspace…" />;

  const groups = navFor(can);
  // A branch that is paused can still reach the platform-team chat.
  const lockedBlock = locked && path !== "/help";
  // Support chat with the platform team belongs to the manager alone.
  const manager = user.role === "manager";
  const { gym } = gymNames(user);
  // A custom role goes by its own name, with the look of the role it is built on.
  const role = titleCase(user.custom_role ?? user.role);
  const look = roleLook(user.role);

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="px-3 py-4 group-data-[collapsible=icon]:px-2">
          <div className="gym-side-card flex items-center gap-3 rounded-2xl p-2.5 shadow-lg shadow-primary/10 group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-none group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:shadow-none">
            <GymLogo user={user} className="size-12 group-data-[collapsible=icon]:size-8" />
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="truncate font-display text-xl font-semibold uppercase leading-tight tracking-wide" title={gym}>
                {gym}
              </p>
              <p className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-[var(--tile)] px-2.5 py-px text-[11px] font-bold text-primary-foreground" style={{ "--tile": look.color } as React.CSSProperties} title={role}>
                <look.icon aria-hidden className="size-3 shrink-0" />
                <span className="truncate">{role}</span>
              </p>
            </div>
          </div>
        </SidebarHeader>
        <SidebarContent>
          {/* One list, no section headings. */}
          <SidebarGroup className="py-0">
            <SidebarGroupContent>
              <NavMenu items={groups.flatMap((g) => g.items)} path={path} />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="border-t p-3 group-data-[collapsible=icon]:p-2">
          <SidebarMenu>
            <SidebarMenuItem style={{ "--tile": "var(--alert)" } as React.CSSProperties}>
              <SidebarMenuButton
                tooltip="Sign out"
                onClick={() => {
                  logout();
                  router.replace("/");
                }}
                className="h-11 cursor-pointer justify-center gap-2.5 rounded-xl border border-alert/40 bg-linear-to-r from-alert/18 to-pink/10 font-semibold text-alert transition-colors hover:border-alert/70 hover:bg-alert/20 hover:text-alert active:text-alert group-data-[collapsible=icon]:border-0"
              >
                <LogOut />
                <span className="group-data-[collapsible=icon]:hidden">Sign out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="gym-canvas min-w-0">
        <TopBar
          user={user}
          canChat={manager && can("support")}
          canCount={manager && can("support")}
          canSettings={can("settings")}
          refreshKey={refreshKey}
          onRefresh={() => {
            setRefreshKey((k) => k + 1);
            reload();
          }}
        />
        {/* --page is the colour of this page's menu button; .gym-page pairs it with green.
            The overview has a palette of its own. */}
        <div key={refreshKey} className="mx-auto w-full min-w-0 max-w-6xl flex-1 p-4 md:p-8" style={path === "/dashboard" ? undefined : ({ "--page": pageLook(path).color } as React.CSSProperties)}>
          <div className={path === "/dashboard" ? undefined : "gym-page"}>{lockedBlock ? <LockedScreen /> : children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
