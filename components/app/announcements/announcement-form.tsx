"use client";

import * as React from "react";
import { Globe, Pencil, Plus, UserCog, Users, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { tint } from "@/components/app/chart-bits";
import { FormRow } from "@/components/app/ui-bits";
import { DateTimeField, isWholeDateTime } from "@/components/app/pickers";
import { DialogBody, FormButtons, FormError } from "@/components/app/section-kit";
import { api, errMsg } from "@/lib/api";
import { fieldErrors } from "@/lib/errors";
import { isoDay } from "@/lib/format";
import type { Announcement } from "@/lib/types";
import { cn } from "@/lib/utils";

export const AUDIENCES: Record<Announcement["audience"], { label: string; icon: LucideIcon; color: string }> = {
  member: { label: "Members", icon: Users, color: "var(--people)" },
  staff: { label: "Staff", icon: UserCog, color: "var(--info)" },
  all: { label: "Everyone", icon: Globe, color: "var(--primary)" },
};

/** `yyyy-mm-ddThh:mm` in the browser's timezone, from an ISO string. */
function toLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function AnnouncementForm({ announcement, onClose, onSaved }: { announcement: Announcement | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = React.useState(announcement?.title ?? "");
  const [body, setBody] = React.useState(announcement?.body ?? "");
  const [audience, setAudience] = React.useState<Announcement["audience"]>(announcement?.audience ?? "member");
  const [publish, setPublish] = React.useState(() => toLocal(announcement?.published_at));
  const [expires, setExpires] = React.useState(() => toLocal(announcement?.expires_at));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setError(null);
    const missing: Record<string, string> = {};
    if (publish && !isWholeDateTime(publish)) missing.published_at = "Add the time, or clear it.";
    if (expires && !isWholeDateTime(expires)) missing.expires_at = "Add the time, or clear it.";
    else if (expires && new Date(expires).getTime() <= (publish ? new Date(publish).getTime() : Date.now())) missing.expires_at = "It has to expire after it is published.";
    if (Object.keys(missing).length) return setErrors(missing);
    setBusy(true);
    const payload = {
      title: title.trim(),
      body,
      audience,
      published_at: publish ? new Date(publish).toISOString() : undefined,
      expires_at: expires ? new Date(expires).toISOString() : null,
    };
    try {
      if (announcement) await api(`/announcements/${announcement.id}/`, { method: "PATCH", body: payload });
      else await api("/announcements/", { method: "POST", body: payload });
      toast.success("Announcement saved.");
      onSaved();
      onClose();
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      setError(Object.keys(fields).length ? null : errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogBody
      icon={announcement ? Pencil : Plus}
      color="var(--pink)"
      title={announcement ? "Edit announcement" : "New announcement"}
      description="Publishing notifies the audience. A future publish time schedules it."
    >
      <form onSubmit={save} className="grid gap-4">
        <FormRow label="Title" htmlFor="an-title" error={errors.title}>
          <Input id="an-title" className="h-11 rounded-xl" placeholder="Holiday opening hours" maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} required />
        </FormRow>
        <FormRow label="Message" htmlFor="an-body" error={errors.body}>
          <Textarea id="an-body" rows={4} className="min-h-28 rounded-xl" placeholder="What should they know?" value={body} onChange={(e) => setBody(e.target.value)} required />
        </FormRow>
        <div className="grid gap-1.5">
          <p className="text-sm font-medium">Who sees it</p>
          <div role="radiogroup" aria-label="Audience" className="grid grid-cols-3 gap-2">
            {(Object.keys(AUDIENCES) as Announcement["audience"][]).map((k) => {
              const a = AUDIENCES[k];
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={audience === k}
                  onClick={() => setAudience(k)}
                  style={tint(a.color)}
                  className={cn(
                    "gym-press flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border p-3 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    audience === k ? "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_14%,transparent)] text-foreground" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  <a.icon className="size-5 text-[var(--tile)]" />
                  {a.label}
                </button>
              );
            })}
          </div>
        </div>
        <FormRow label="Publish at" htmlFor="an-pub" error={errors.published_at} hint={announcement ? undefined : "Leave empty to publish now."}>
          <DateTimeField id="an-pub" label="Publish" placeholder="Now" value={publish} onChange={setPublish} clearable={!announcement} />
        </FormRow>
        <FormRow label="Expires at" htmlFor="an-exp" error={errors.expires_at} hint="Leave empty to keep it up.">
          <DateTimeField id="an-exp" label="Expiry" placeholder="No end date" min={publish.slice(0, 10) || isoDay(new Date())} defaultTime="23:59" allowNow={false} value={expires} onChange={setExpires} clearable />
        </FormRow>
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label={announcement ? "Save changes" : "Publish"} busyLabel="Saving…" />
      </form>
    </DialogBody>
  );
}
