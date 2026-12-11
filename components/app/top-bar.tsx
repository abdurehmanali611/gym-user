"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound, MapPin, MessagesSquare, RefreshCw } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { NotificationBell } from "@/components/app/notification-bell";
import { RenewalButton } from "@/components/app/renewal-button";
import { ChangePasswordDialog } from "@/components/app/change-password-dialog";
import { AnnouncementBanner } from "@/components/app/announcement-banner";
import { SupportSheet } from "@/components/app/support-chat";
import { TOOL } from "@/components/app/tool-style";
import { api } from "@/lib/api";
import { initials } from "@/lib/format";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

export function gymNames(user: User) {
  const branch = user.tenant?.name ?? "No branch";
  return { gym: user.tenant?.gym_name || user.tenant?.name || "AuraFit", branch };
}

/** The gym's own logo, or its initials when none was uploaded. */
export function GymLogo({ user, className }: { user: User; className?: string }) {
  const { gym } = gymNames(user);
  const url = user.tenant?.logo_url;
  return (
    <span className={cn("block shrink-0 rounded-xl bg-linear-to-br from-primary via-info to-people p-[2px] shadow-sm", className)}>
      <span className={cn("grid size-full place-items-center overflow-hidden rounded-[10px]", url ? "bg-white" : "bg-card")}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- the gym's uploaded logo, on a remote host
          <img src={url} alt={`${gym} logo`} className="size-full object-contain" />
        ) : (
          <span className="font-display text-sm font-bold text-primary">{initials(gym)}</span>
        )}
      </span>
    </span>
  );
}

/** Opens the support chat sheet; shows the number of unread replies. */
function ChatButton({ canCount }: { canCount: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [unread, setUnread] = React.useState(0);
  const load = React.useCallback(() => {
    if (!canCount) return;
    api<{ messages: number }>("/support/threads/unread-count/")
      .then((r) => setUnread(r.messages))
      .catch(() => {});
  }, [canCount]);
  React.useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn(TOOL, "bg-people/12 text-people ring-people/30 hover:bg-people/22")} aria-label={unread ? `Support chat, ${unread} unread` : "Support chat"} title="Support chat">
        <MessagesSquare />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-alert px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-background">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      <SupportSheet open={open} onOpenChange={setOpen} onRead={load} />
    </>
  );
}

export function TopBar({ user, canChat, canCount, canSettings, onRefresh, refreshKey }: { user: User; canChat: boolean; canCount: boolean; canSettings: boolean; onRefresh: () => void; refreshKey: number }) {
  const { gym, branch } = gymNames(user);
  const [spinning, setSpinning] = React.useState(false);
  const [password, setPassword] = React.useState(false);
  const logo = <GymLogo user={user} className="size-10" />;

  return (
    <header className="gym-topbar sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
      <div aria-hidden className="gym-topbar-line h-0.5 w-full bg-linear-to-r from-primary via-money to-people" />
      <div className="flex h-16 items-center gap-3 px-3 sm:px-4">
        <SidebarTrigger aria-label="Toggle sidebar" />
        <span aria-hidden className="hidden h-8 w-px bg-border sm:block" />
        <div className="gym-brand min-w-0">
          <p className="gym-topbar-name truncate font-display text-lg font-semibold uppercase leading-tight tracking-wide">{gym}</p>
          <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
            <MapPin className="size-3 shrink-0 text-primary" />
            <span className="truncate">{branch}</span>
            <span aria-hidden className="ml-1 size-1.5 shrink-0 rounded-full bg-success" />
          </p>
        </div>

        <div className="gym-tools ml-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            className={cn(TOOL, "bg-primary/12 text-primary ring-primary/30 hover:bg-primary/22")}
            aria-label="Refresh this page"
            title="Refresh data"
            onClick={() => {
              setSpinning(true);
              onRefresh();
              setTimeout(() => setSpinning(false), 900);
            }}
          >
            <RefreshCw className={cn(spinning && "animate-spin motion-reduce:animate-none")} />
          </button>
          {user.role === "manager" && <RenewalButton key={`renewal-${refreshKey}`} />}
          {canChat && <ChatButton key={refreshKey} canCount={canCount} />}
          <NotificationBell key={`bell-${refreshKey}`} />
          <button type="button" onClick={() => setPassword(true)} className={cn(TOOL, "bg-info/12 text-info ring-info/30 hover:bg-info/22")} aria-label="Change password" title="Change password">
            <KeyRound />
          </button>
          <ChangePasswordDialog open={password} onOpenChange={setPassword} />
          <span aria-hidden className="hidden h-8 w-px bg-border sm:block" />
          {canSettings ? (
            <Link href="/settings" aria-label="Settings" title={gym} className="rounded-xl outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transform-none max-[26rem]:hidden">
              {logo}
            </Link>
          ) : (
            <span title={gym} className="max-[26rem]:hidden">{logo}</span>
          )}
        </div>
      </div>
      {user.role === "receptionist" && <AnnouncementBanner user={user} refreshKey={refreshKey} />}
    </header>
  );
}
