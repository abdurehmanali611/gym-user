"use client";

import * as React from "react";
import { Megaphone, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { DialogBody } from "@/components/app/section-kit";
import { useAll } from "@/hooks/use-fetch";
import { noticeKey, useDismissedNotices } from "@/lib/dismissed-notices";
import { dateTime } from "@/lib/format";
import type { Announcement, User } from "@/lib/types";

/** Active announcements for this user, as slim banners floating under the top bar. Each shows its
    title and one line of text; "See more" opens the whole notice, the x closes it on this device. */
export function AnnouncementBanner({ user, refreshKey }: { user: User; refreshKey: number }) {
  const feed = useAll<Announcement>("/announcements/feed/");
  const { keys, dismiss } = useDismissedNotices(user.id);
  const [open, setOpen] = React.useState<Announcement | null>(null);
  const reload = feed.reload;
  React.useEffect(() => {
    if (refreshKey) reload();
  }, [refreshKey, reload]);
  React.useEffect(() => {
    const t = setInterval(reload, 120000);
    return () => clearInterval(t);
  }, [reload]);

  const active = (feed.data ?? []).filter((a) => !a.is_expired && !keys.has(noticeKey(a)));
  if (active.length === 0) return null;

  return (
    <>
      {/* Floats just under the top bar, so the page sits the same with or without it. Only the notices
          take clicks; the page stays usable around them. It stays inside the top bar's z-20, below dialogs and menus. */}
      <ul className="pointer-events-none absolute inset-x-0 top-full mx-auto flex max-h-[40vh] w-full max-w-2xl flex-col gap-1.5 overflow-y-auto px-3 pb-5 pt-2" aria-label="Announcements">
        {active.map((a) => (
          <li key={noticeKey(a)} className="gym-fade-in pointer-events-auto flex shrink-0 items-center gap-2.5 rounded-xl bg-[color-mix(in_oklab,var(--indigo)_14%,#0c1714)] py-1 pl-1.5 pr-1 shadow-[0_12px_24px_-8px_rgb(0_0_0/0.75)] ring-1 ring-indigo/45">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-indigo/15 text-indigo">
              <Megaphone className="size-4" />
            </span>
            <p className="min-w-0 flex-1 truncate text-sm">
              <span className="font-semibold">{a.title}</span>
              <span className="text-muted-foreground"> · {a.body.replace(/\s+/g, " ")}</span>
            </p>
            <button type="button" onClick={() => setOpen(a)} className="shrink-0 cursor-pointer rounded px-1 text-xs font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              See more
            </button>
            <button type="button" onClick={() => dismiss(a)} aria-label={`Close ${a.title}`} title="Close" className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <X className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={Boolean(open)} onOpenChange={(o) => !o && setOpen(null)}>
        {open && (
          <DialogBody icon={Megaphone} color="var(--indigo)" title={open.title} description={`${dateTime(open.published_at)}${open.created_by_name ? ` · ${open.created_by_name}` : ""}`}>
            <p className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap break-words rounded-2xl border bg-muted/40 px-4 py-3 text-sm">{open.body}</p>
          </DialogBody>
        )}
      </Dialog>
    </>
  );
}
