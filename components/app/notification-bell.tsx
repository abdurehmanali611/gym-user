"use client";

import * as React from "react";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { api, errMsg, type Page } from "@/lib/api";
import { ago } from "@/lib/format";
import { TOOL } from "@/components/app/tool-style";
import { LoadingText, Spin } from "@/components/app/loaders";
import { cn } from "@/lib/utils";
import type { AppNotification } from "@/lib/types";

/** Bell with an unread count; polls every 30 s and loads the list when opened. */
export function NotificationBell() {
  const [unread, setUnread] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<AppNotification[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const refreshCount = React.useCallback(() => {
    api<{ unread: number }>("/notifications/unread-count/")
      .then((r) => setUnread(r.unread))
      .catch(() => {});
  }, []);

  const loadList = React.useCallback(() => {
    api<Page<AppNotification> | AppNotification[]>("/notifications/", { params: { page: 1 } })
      .then((r) => {
        setItems(Array.isArray(r) ? r : r.results);
        setError(null);
      })
      .catch((e) => setError(errMsg(e)));
  }, []);

  React.useEffect(() => {
    refreshCount();
    const t = setInterval(refreshCount, 30000);
    return () => clearInterval(t);
  }, [refreshCount]);

  React.useEffect(() => {
    if (open) loadList();
  }, [open, loadList]);

  async function read(n: AppNotification) {
    if (n.is_read) return;
    try {
      await api(`/notifications/${n.id}/read/`, { method: "POST" });
      setItems((xs) => xs?.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)) ?? null);
      setUnread((u) => Math.max(0, u - 1));
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function readAll() {
    try {
      await api("/notifications/read-all/", { method: "POST" });
      setItems((xs) => xs?.map((x) => ({ ...x, is_read: true })) ?? null);
      setUnread(0);
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={cn(TOOL, "bg-money/12 text-money ring-money/30 hover:bg-money/22")} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} title="Notifications">
          <Bell />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-alert px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-background">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-semibold">Notifications</p>
          <Button variant="ghost" size="sm" onClick={readAll} disabled={unread === 0}>
            <CheckCheck /> Mark all read
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {error ? (
            <p className="p-4 text-sm text-destructive">{error}</p>
          ) : items === null ? (
            <p className="flex items-center gap-2.5 p-4 text-sm text-primary">
              <Spin /> <LoadingText>Fetching notifications…</LoadingText>
            </p>
          ) : items.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">You are all caught up.</p>
          ) : (
            <ul>
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => read(n)}
                    className="flex w-full gap-2 border-b px-3 py-2.5 text-left text-sm last:border-0 hover:bg-muted"
                  >
                    <span className={n.is_read ? "mt-1.5 size-2 shrink-0" : "mt-1.5 size-2 shrink-0 rounded-full bg-primary"} aria-hidden />
                    <span className="min-w-0">
                      <span className={n.is_read ? "block" : "block font-medium"}>{n.title}</span>
                      {n.body && <span className="block text-xs text-muted-foreground">{n.body}</span>}
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">{ago(n.created_at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
