"use client";

import * as React from "react";
import type { Announcement } from "@/lib/types";

/* Closing a banner is remembered on this device only. A key is "<id>:<updated_at>", so editing
   an announcement changes its key and it shows again. */
const EVENT = "gym:dismissed-notices";
const storeKey = (userId: number | undefined) => `gym.dismissed-notices.${userId ?? 0}`;

export const noticeKey = (a: Pick<Announcement, "id" | "updated_at">) => `${a.id}:${a.updated_at ?? ""}`;

function read(userId: number | undefined): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(storeKey(userId)) ?? "[]");
    return Array.isArray(raw) ? raw.filter((k) => typeof k === "string") : [];
  } catch {
    return [];
  }
}

export function useDismissedNotices(userId: number | undefined) {
  const [keys, setKeys] = React.useState<string[]>([]);
  React.useEffect(() => {
    const load = () => setKeys(read(userId));
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, [userId]);
  const dismiss = React.useCallback(
    (a: Pick<Announcement, "id" | "updated_at">) => {
      const next = Array.from(new Set([...read(userId), noticeKey(a)])).slice(-200);
      try {
        localStorage.setItem(storeKey(userId), JSON.stringify(next));
      } catch {
        /* storage full or blocked: it just shows again next time */
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [userId],
  );
  return { keys: React.useMemo(() => new Set(keys), [keys]), dismiss };
}
