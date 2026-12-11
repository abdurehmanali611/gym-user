"use client";

import * as React from "react";
import { Bug, Headset, Lightbulb, MessageCircle, Send, Sparkles, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { AttachButton, AttachmentTray, MessageImages, useAttachments } from "@/components/app/chat-images";
import { LoadingPanel, Spin } from "@/components/app/loaders";
import { api, apiAll, errMsg, type Page } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date, timeOnly } from "@/lib/format";
import type { FeedbackItem, SupportMessage, SupportThread } from "@/lib/types";
import { cn } from "@/lib/utils";

// One conversation with the Apex Solution team, laid out after hotcol-user's manager feedback sheet.
// It merges the branch's support messages and its feedback (with Apex's replies) into one timeline.

type Kind = "message" | FeedbackItem["kind"];
const KINDS: { key: Kind; label: string; icon: LucideIcon; chip: string; placeholder: string }[] = [
  { key: "message", label: "Message", icon: MessageCircle, chip: "border-primary bg-primary/18 text-primary", placeholder: "Write your message to Apex…" },
  { key: "feedback", label: "Feedback", icon: Sparkles, chip: "border-people bg-people/18 text-people", placeholder: "Tell us what you think…" },
  { key: "bug", label: "Bug", icon: Bug, chip: "border-alert bg-alert/18 text-alert", placeholder: "What is broken, and what did you do?" },
  { key: "idea", label: "Idea", icon: Lightbulb, chip: "border-money bg-money/18 text-money", placeholder: "What would make your day easier?" },
];

type Entry = { id: string; mine: boolean; who: string; body: string; images?: string[]; at: string; kind: Kind; status?: string };

function Bubble({ e }: { e: Entry }) {
  const kind = KINDS.find((k) => k.key === e.kind)!;
  return (
    <div className={cn("gym-fade-in flex max-w-[85%] flex-col gap-1", e.mine ? "ml-auto items-end" : "items-start")}>
      <p className="px-1 text-[10px] font-semibold text-muted-foreground">{e.who}</p>
      <div
        className={cn(
          "space-y-1.5 rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm",
          e.mine ? "rounded-br-md bg-linear-to-br from-primary to-[color-mix(in_oklab,var(--primary)_62%,var(--info))] text-primary-foreground" : "rounded-bl-md border border-people/30 bg-card",
        )}
      >
        {e.kind !== "message" && (
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide", e.mine ? "bg-black/18" : "bg-people/15 text-people")}>
            <kind.icon className="size-3" /> {kind.label}
            {e.status && e.status !== "new" ? ` · ${e.status}` : ""}
          </span>
        )}
        {e.images?.length ? <MessageImages urls={e.images} /> : null}
        {e.body && <p className="whitespace-pre-wrap text-pretty">{e.body}</p>}
      </div>
      <p className="px-1 text-[10px] text-muted-foreground">{timeOnly(e.at)}</p>
    </div>
  );
}

/** The timeline and composer. Fills its parent: used in the side sheet and on the support page. */
export function SupportChat({ onRead }: { onRead?: () => void }) {
  const { can } = useAuth();
  const canChat = can("support");
  const canFeedback = can("feedback", "create");
  const [entries, setEntries] = React.useState<Entry[] | null>(null);
  const [latest, setLatest] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [kind, setKind] = React.useState<Kind>(canChat ? "message" : "feedback");
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const listRef = React.useRef<HTMLDivElement>(null);
  const files = useAttachments();
  const onReadRef = React.useRef(onRead);
  React.useEffect(() => {
    onReadRef.current = onRead;
  });

  const load = React.useCallback(async () => {
    try {
      const threads = canChat ? await apiAll<SupportThread>("/support/threads/") : [];
      const recent = [...threads].sort((a, b) => (b.last_message_at ?? "").localeCompare(a.last_message_at ?? "")).slice(0, 15);
      const [perThread, feedback] = await Promise.all([
        Promise.all(recent.map((t) => apiAll<SupportMessage>(`/support/threads/${t.id}/messages/`))),
        can("feedback") ? api<Page<FeedbackItem>>("/feedback/").then((r) => r.results) : Promise.resolve([] as FeedbackItem[]),
      ]);
      const all: Entry[] = [
        ...perThread.flat().map((m) => ({ id: `m${m.id}`, mine: m.side === "tenant", who: m.side === "tenant" ? m.sender_name : "Apex Team", body: m.body, images: m.images, at: m.created_at, kind: "message" as Kind })),
        ...feedback.flatMap((f) => {
          const sent: Entry = { id: `f${f.id}`, mine: true, who: "You", body: f.body, at: f.created_at, kind: f.kind, status: f.status };
          return f.admin_note ? [sent, { id: `r${f.id}`, mine: false, who: "Apex Team", body: f.admin_note, at: f.created_at, kind: f.kind }] : [sent];
        }),
      ].sort((a, b) => a.at.localeCompare(b.at));
      setEntries(all);
      setLatest(recent[0]?.id ?? null);
      setError(null);
      const unread = recent.filter((t) => t.unread > 0);
      if (unread.length) {
        await Promise.all(unread.map((t) => api(`/support/threads/${t.id}/read/`, { method: "POST" })));
        onReadRef.current?.();
      }
    } catch (e) {
      setError(errMsg(e));
    }
  }, [canChat, can]);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load of the timeline
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [load]);

  React.useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries?.length]);

  async function send() {
    const body = draft.trim();
    const images = kind === "message" ? files.urls : [];
    if ((!body && !images.length) || sending || (kind === "message" && files.uploading)) return;
    setSending(true);
    try {
      if (kind === "message") {
        if (latest) await api(`/support/threads/${latest}/messages/`, { method: "POST", body: { body, images } });
        else await api("/support/threads/", { method: "POST", body: { subject: "Support chat", body, images } });
        files.clear();
      } else {
        await api("/feedback/", { method: "POST", body: { kind, body } });
        toast.success("Thank you. Your feedback was sent.");
      }
      setDraft("");
      await load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSending(false);
    }
  }

  const choices = KINDS.filter((k) => (k.key === "message" ? canChat : canFeedback));
  const active = KINDS.find((k) => k.key === kind)!;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={listRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-linear-to-b from-people/8 via-transparent to-primary/6 px-4 py-4">
        {entries === null && !error ? (
          <LoadingPanel compact label="Opening the conversation…" color="var(--pink)" icon={Headset} />
        ) : error && !entries ? (
          <div className="rounded-xl border border-alert/35 bg-alert/10 p-4 text-center text-sm">
            <p>{error}</p>
            <Button variant="outline" size="sm" className="mt-2" onClick={load}>
              Try again
            </Button>
          </div>
        ) : entries!.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-people/35 bg-card/70 p-7 text-center text-sm text-muted-foreground">
            <span className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-linear-to-br from-people/30 to-primary/25 text-people">
              <Headset className="size-6" />
            </span>
            <p className="text-base font-semibold text-foreground">Start a conversation</p>
            <p className="mt-1.5 text-pretty leading-relaxed">Ask Apex about billing, setup or the door, or share a bug or an idea.</p>
          </div>
        ) : (
          entries!.map((e, i) => (
            <React.Fragment key={e.id}>
              {(i === 0 || date(entries![i - 1].at) !== date(e.at)) && (
                <p className="mx-auto w-fit rounded-full border bg-card px-3 py-0.5 text-[11px] font-semibold text-muted-foreground">{date(e.at)}</p>
              )}
              <Bubble e={e} />
            </React.Fragment>
          ))
        )}
      </div>

      {choices.length > 0 && (
        <div className="space-y-2.5 border-t bg-card p-3.5" {...(kind === "message" ? files.dropProps : {})}>
          {choices.length > 1 && (
            <div role="radiogroup" aria-label="Send as" className="flex flex-wrap gap-1.5">
              {choices.map((k) => (
                <button
                  key={k.key}
                  type="button"
                  role="radio"
                  aria-checked={kind === k.key}
                  onClick={() => setKind(k.key)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold outline-none transition focus-visible:ring-2 focus-visible:ring-ring",
                    kind === k.key ? k.chip : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  <k.icon className="size-3.5" /> {k.label}
                </button>
              ))}
            </div>
          )}
          {kind === "message" && <AttachmentTray files={files} />}
          <Textarea
            aria-label={active.label}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={active.placeholder}
            rows={3}
            maxLength={4000}
            disabled={sending}
            className="resize-none rounded-xl"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {kind === "message" && <AttachButton files={files} disabled={sending} />}
              <p className="text-[11px] leading-snug text-muted-foreground">Enter to send · Shift+Enter for a new line</p>
            </div>
            <Button
              type="button"
              className="h-9 shrink-0 rounded-xl px-4"
              disabled={sending || (kind === "message" ? files.uploading || (!draft.trim() && !files.urls.length) : !draft.trim())}
              onClick={send}
            >
              {sending ? <Spin /> : <Send />} Send
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SupportSheet({ open, onOpenChange, onRead }: { open: boolean; onOpenChange: (o: boolean) => void; onRead?: () => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b bg-linear-to-r from-people/18 via-primary/10 to-transparent px-4 py-4 text-left">
          <div className="flex items-center gap-3 pr-8">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-people to-primary text-primary-foreground">
              <Headset className="size-5" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="flex items-center gap-2 font-display text-xl font-semibold uppercase tracking-wide">
                Support chat
                <span className="rounded-full bg-people/18 px-2 py-0.5 font-sans text-[10px] font-bold normal-case tracking-normal text-people">Apex Team</span>
              </SheetTitle>
              <SheetDescription className="text-xs">Billing, setup, bugs and ideas. Replies appear here.</SheetDescription>
            </div>
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1">{open && <SupportChat onRead={onRead} />}</div>
      </SheetContent>
    </Sheet>
  );
}
