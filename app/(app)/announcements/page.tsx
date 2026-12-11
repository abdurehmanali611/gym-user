"use client";

import * as React from "react";
import { format } from "date-fns";
import { CalendarClock, CircleX, History, Megaphone, Pencil, Plus, Radio, Search, Trash2, UserRound, Users, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { AnnouncementForm, AUDIENCES } from "@/components/app/announcements/announcement-form";
import { tint } from "@/components/app/chart-bits";
import { ClassTile } from "@/components/app/classes/tiles";
import { Combobox } from "@/components/app/pickers";
import { Divider, Empty, ErrorBox, Loading, NoAccess } from "@/components/app/ui-bits";
import { DialogBody, SearchBox, Section, type View } from "@/components/app/section-kit";
import { Spin } from "@/components/app/loaders";
import { useAuth } from "@/lib/auth";
import { noticeKey, useDismissedNotices } from "@/lib/dismissed-notices";
import { useAll } from "@/hooks/use-fetch";
import { api, errMsg } from "@/lib/api";
import { dateTime, timeOnly } from "@/lib/format";
import type { Announcement } from "@/lib/types";
import { cn } from "@/lib/utils";

// Green for what is live, the colour of the Announcements menu button for what has expired,
// and the two together for what is still to come.
const GREEN = "var(--primary)";
const MENU = "var(--page, var(--pink))";

const VIEWS: View[] = [
  { key: "live", label: "Live", hint: "Showing now", icon: Radio, color: GREEN },
  { key: "scheduled", label: "Scheduled", hint: "Going out later", icon: CalendarClock, color: GREEN },
  { key: "expired", label: "Expired", hint: "Taken down", icon: History, color: MENU },
];

/** The Scheduled card: green on the left running into the menu colour on the right. */
const blend = (on: boolean) =>
  cn(
    "border-[color-mix(in_oklab,var(--page,var(--pink))_60%,transparent)] shadow-[-16px_24px_44px_-30px_var(--primary),16px_24px_44px_-30px_var(--page,var(--pink))] [&_.gym-dot]:[background-image:linear-gradient(135deg,var(--primary),var(--page,var(--pink)))] [&>span:last-child]:bg-[linear-gradient(90deg,var(--primary),var(--page,var(--pink)))]",
    on
      ? "bg-[linear-gradient(110deg,color-mix(in_oklab,var(--primary)_52%,var(--card)),color-mix(in_oklab,var(--primary)_10%,var(--card))_50%,color-mix(in_oklab,var(--page,var(--pink))_60%,var(--card)))]"
      : "bg-[linear-gradient(110deg,color-mix(in_oklab,var(--primary)_32%,var(--card)),var(--card)_50%,color-mix(in_oklab,var(--page,var(--pink))_40%,var(--card)))]",
  );

/** What the list shows while none of the three cards is picked. */
const ALL: View = { key: "all", label: "All notices", hint: "Everything posted", icon: Megaphone, color: GREEN };

const FILTERS = [
  { value: "", label: "Any audience" },
  { value: "member", label: "Members" },
  { value: "staff", label: "Staff" },
  { value: "all", label: "Everyone" },
];

function stateOf(a: Announcement): "live" | "scheduled" | "expired" {
  const now = Date.now();
  if (new Date(a.published_at).getTime() > now) return "scheduled";
  if (a.expires_at && new Date(a.expires_at).getTime() < now) return "expired";
  return "live";
}

export default function AnnouncementsPage() {
  const { can } = useAuth();
  if (!can("announcements")) return <NoAccess />;
  return can("announcements", "create") ? <Announcements /> : <NoticeHistory />;
}

const HISTORY: View = { key: "history", label: "History", hint: "Expired or closed on this device", icon: History, color: GREEN };

/** The two ways a notice gets into the history. */
const PAST: View[] = [
  { key: "closed", label: "Closed by you", hint: "Still running", icon: CircleX, color: GREEN },
  { key: "expired", label: "Expired", hint: "Taken down", icon: History, color: MENU },
];

/** Read-only list for staff who do not write notices: what they no longer see in the banner. */
function NoticeHistory() {
  const { user } = useAuth();
  const feed = useAll<Announcement>("/announcements/feed/");
  const { keys } = useDismissedNotices(user?.id);
  const [picked, setPicked] = React.useState("all");
  const [q, setQ] = React.useState("");
  const past = (feed.data ?? []).filter((a) => a.is_expired || keys.has(noticeKey(a)));
  const inView = (key: string) => (key === "all" ? past : past.filter((a) => a.is_expired === (key === "expired")));
  const view = PAST.find((v) => v.key === picked) ?? HISTORY;
  const term = q.trim().toLowerCase();
  const shown = inView(view.key === "history" ? "all" : view.key).filter((a) => !term || a.title.toLowerCase().includes(term) || a.body.toLowerCase().includes(term));
  return (
    <>
      <h1 className="sr-only">Announcements</h1>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        {PAST.map((v) => (
          // A second click on the picked card goes back to the whole history.
          <ClassTile key={v.key} className="min-h-36" view={v} count={feed.data ? inView(v.key).length : undefined} on={view.key === v.key} onPick={() => setPicked(view.key === v.key ? "all" : v.key)} />
        ))}
      </div>

      <Divider />

      <Section
        view={{ ...view, color: GREEN }}
        subtitle={!feed.data ? "Fetching notices…" : `${shown.length} ${shown.length === 1 ? "notice" : "notices"}${term ? ` matching “${q.trim()}”` : ""}`}
      >
        <div className="mb-5 grid gap-3 rounded-2xl border border-primary/20 bg-[linear-gradient(110deg,color-mix(in_oklab,var(--primary)_10%,transparent),color-mix(in_oklab,var(--page,var(--pink))_10%,transparent))] p-3 sm:p-4">
          <Filter icon={Search} label="Search" className="[&>div]:w-full sm:[&>div]:w-full">
            <SearchBox label="Search announcements" placeholder="Title or message" value={q} onChange={setQ} />
          </Filter>
        </div>
        {feed.error ? (
          <ErrorBox message={feed.error} onRetry={feed.reload} />
        ) : !feed.data ? (
          <Loading />
        ) : shown.length === 0 ? (
          <Empty title={term ? "No notice matches" : "No past announcements"} hint={term ? "Try another search." : "Expired notices, and ones you closed, appear here."} />
        ) : (
          <ul className="gym-fade-in grid gap-4 md:grid-cols-2">
            {shown.map((a) => (
              <Notice key={a.id} a={a} />
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

function Announcements() {
  const { can } = useAuth();
  const write = can("announcements", "create");
  const list = useAll<Announcement>("/announcements/");
  const [picked, setPicked] = React.useState("all");
  const [audience, setAudience] = React.useState("");
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<Announcement | "new" | null>(null);
  const [removing, setRemoving] = React.useState<Announcement | null>(null);
  const [busy, setBusy] = React.useState(false);

  const view = VIEWS.find((v) => v.key === picked) ?? ALL;
  const rows = list.data ?? [];
  const inView = (key: string) => (key === "all" ? rows : rows.filter((a) => stateOf(a) === key));
  const term = q.trim().toLowerCase();
  const shown = inView(view.key).filter((a) => (!audience || a.audience === audience) && (!term || a.title.toLowerCase().includes(term) || a.body.toLowerCase().includes(term)));
  const narrowed = Boolean(term || audience || view.key !== "all");

  async function remove() {
    if (!removing) return;
    setBusy(true);
    try {
      await api(`/announcements/${removing.id}/`, { method: "DELETE" });
      toast.success("Announcement deleted.");
      setRemoving(null);
      list.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="sr-only">Announcements</h1>
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {VIEWS.map((v) => (
          // A second click on the picked card goes back to every notice.
          <ClassTile key={v.key} className={cn("min-h-36", v.key === "scheduled" && blend(view.key === v.key))} view={v} count={list.data ? inView(v.key).length : undefined} on={view.key === v.key} onPick={() => setPicked(view.key === v.key ? "all" : v.key)} />
        ))}
      </div>

      <Divider />

      <Section
        view={{ ...view, color: GREEN }}
        subtitle={!list.data ? "Fetching notices…" : `${shown.length} ${shown.length === 1 ? "notice" : "notices"}${term ? ` matching “${q.trim()}”` : ""}`}
        tools={
          write && (
            <Button className="gym-press h-11 rounded-xl px-5 font-semibold shadow-[0_14px_28px_-14px_var(--primary)]" onClick={() => setEditing("new")}>
              <Plus /> New announcement
            </Button>
          )
        }
      >
        <div className="mb-5 grid gap-3 rounded-2xl border border-primary/20 bg-[linear-gradient(110deg,color-mix(in_oklab,var(--primary)_10%,transparent),color-mix(in_oklab,var(--page,var(--pink))_10%,transparent))] p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] sm:p-4">
          <Filter icon={Search} label="Search" className="[&>div]:w-full sm:[&>div]:w-full">
            <SearchBox label="Search announcements" placeholder="Title or message" value={q} onChange={setQ} />
          </Filter>
          <Filter icon={Users} label="Audience">
            <Combobox label="Audience" value={audience} onChange={setAudience} options={FILTERS} searchPlaceholder="Search audiences…" className="h-10 w-full" />
          </Filter>
        </div>
        {list.error ? (
          <ErrorBox message={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <Loading />
        ) : shown.length === 0 ? (
          <Empty title={narrowed ? "No notice matches" : "No announcements"} hint={narrowed ? "Pick another card, audience or search." : write ? "Post a notice to tell members about holidays, closures or offers." : "Nothing posted yet."} />
        ) : (
          <ul className={cn("gym-fade-in grid gap-4 md:grid-cols-2", list.loading && "opacity-60")}>
            {shown.map((a) => (
              <Notice key={a.id} a={a} onEdit={can("announcements", "edit") ? () => setEditing(a) : undefined} onDelete={can("announcements", "delete") ? () => setRemoving(a) : undefined} />
            ))}
          </ul>
        )}
      </Section>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <AnnouncementForm announcement={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={list.reload} />}
      </Dialog>
      <Dialog open={Boolean(removing)} onOpenChange={(o) => !o && setRemoving(null)}>
        <DialogBody icon={Trash2} color="var(--alert)" title="Delete announcement" description="It disappears for everyone. This cannot be undone.">
          <p className="rounded-2xl border border-alert/30 bg-alert/10 px-4 py-3 font-semibold break-words">{removing?.title}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={() => setRemoving(null)}>
              Keep it
            </Button>
            <Button type="button" variant="destructive" className="gym-press h-11 rounded-xl font-semibold" disabled={busy} onClick={remove}>
              {busy ? <Spin /> : <Trash2 />} {busy ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogBody>
      </Dialog>
    </>
  );
}

/** One control of the filter bar under its name. */
function Filter({ icon: Icon, label, className, children }: { icon: LucideIcon; label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span aria-hidden className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        <Icon className="size-3.5 text-primary" /> {label}
      </span>
      {children}
    </div>
  );
}

const STATE_LOOK = {
  live: { label: "Live", color: GREEN, other: MENU, icon: Radio },
  scheduled: { label: "Scheduled", color: GREEN, other: MENU, icon: CalendarClock },
  expired: { label: "Expired", color: MENU, other: GREEN, icon: History },
};

function Notice({ a, onEdit, onDelete }: { a: Announcement; onEdit?: () => void; onDelete?: () => void }) {
  const [whole, setWhole] = React.useState(false);
  const state = stateOf(a);
  const look = STATE_LOOK[state];
  const audience = AUDIENCES[a.audience];
  const long = a.body.length > 180 || a.body.split("\n").length > 3;
  const out = new Date(a.published_at);
  const chip = "flex min-w-0 items-center gap-1.5 rounded-full border bg-background/50 px-2.5 py-1 text-xs";
  return (
    <li
      style={{ ...tint(look.color), "--other": look.other } as React.CSSProperties}
      className={cn("gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]", state === "expired" && "opacity-85")}
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
      <div className={cn("relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_26%,var(--card)))] p-4", state === "scheduled" && "bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_50%,color-mix(in_oklab,var(--other)_48%,var(--card)))]")}>
        <Megaphone aria-hidden className="pointer-events-none absolute -bottom-7 right-10 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
        {/* The day it goes, or went, out. */}
        <div className={cn("relative grid min-w-20 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,var(--tile),color-mix(in_oklab,var(--tile)_55%,#000))] px-3 py-2.5 text-center text-white shadow-[0_14px_26px_-12px_var(--tile)]", state === "scheduled" && "bg-[linear-gradient(150deg,color-mix(in_oklab,var(--tile)_80%,#000),color-mix(in_oklab,var(--other)_80%,#000))]")}>
          <span className="mb-1.5 w-full border-b border-white/30 pb-1.5 text-[11px] font-bold uppercase leading-none tracking-[0.08em]">{format(out, "MMM")}</span>
          <span className="font-display text-3xl font-semibold leading-none tabular-nums">{format(out, "d")}</span>
          <span className="mt-1 text-[11px] font-medium leading-none tabular-nums opacity-85">{timeOnly(a.published_at)}</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <h3 className="line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide">{a.title}</h3>
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--tile)_50%,transparent)] bg-background/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--tile)]">
            <look.icon className={cn("size-3", state === "live" && "animate-pulse")} />
            {look.label}
          </span>
        </div>
        {onDelete && (
          <Button variant="ghost" size="icon-sm" className="gym-press relative -mr-1 shrink-0 self-start rounded-lg text-muted-foreground hover:bg-alert/15 hover:text-alert" aria-label={`Delete ${a.title}`} onClick={onDelete}>
            <Trash2 />
          </Button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3.5 p-4">
        <div className="flex-1 rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_12%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-3.5 py-3">
          <p className={cn("whitespace-pre-wrap break-words text-sm leading-relaxed", long && !whole && "line-clamp-3")}>{a.body}</p>
          {long && (
            <button type="button" aria-expanded={whole} onClick={() => setWhole((w) => !w)} className="mt-1.5 cursor-pointer rounded text-xs font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              {whole ? "Show less" : "Read more"}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <span className={chip}>
            <audience.icon className="size-3.5 shrink-0 text-[var(--tile)]" /> {audience.label}
          </span>
          <span className={chip}>
            <CalendarClock className="size-3.5 shrink-0 text-[var(--other)]" />
            <span className="truncate">{a.expires_at ? `${state === "expired" ? "Ended" : "Until"} ${dateTime(a.expires_at)}` : "No end date"}</span>
          </span>
          {a.created_by_name && (
            <span className={chip}>
              <UserRound className="size-3.5 shrink-0 text-[var(--tile)]" /> <span className="truncate">{a.created_by_name}</span>
            </span>
          )}
        </div>

        {onEdit && (
          <Button variant="outline" size="sm" className="gym-press h-10 w-full rounded-xl" aria-label={`Edit ${a.title}`} onClick={onEdit}>
            <Pencil /> Edit
          </Button>
        )}
      </div>
    </li>
  );
}
