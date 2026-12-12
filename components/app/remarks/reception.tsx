"use client";

import * as React from "react";
import { CalendarCheck, CalendarDays, Check, CircleCheck, CircleX, ClipboardCheck, Eye, FileText, Hourglass, MapPin, MessageSquareText, Plus, Send, TrendingUp, Undo2, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ClassTile } from "@/components/app/classes/tiles";
import { Filter } from "@/components/app/door/shared";
import { Combobox } from "@/components/app/pickers";
import { DialogBody, FormButtons, FormError, Section, type View } from "@/components/app/section-kit";
import { CHIP, PANEL, PersonCard } from "@/components/app/trainers/person-card";
import { Divider, Empty, ErrorBox, FormRow, Loading, Pager } from "@/components/app/ui-bits";
import { DateFilters, FilterBar, GREEN, lastDays, MENU, STATUS_LABEL, TrainerFilter, useTrainerOptions, type FeedbackList, type OutcomeRow, type Outcomes, type ReviewKind, type ReviewRow, type Reviews, type ReviewStatus } from "@/components/app/remarks/shared";
import { useFetch } from "@/hooks/use-fetch";
import { api, errMsg } from "@/lib/api";
import { date, dateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const VIEWS: View[] = [
  { key: "outcomes", label: "Outcomes", hint: "To mark", icon: CalendarCheck, color: GREEN },
  { key: "revision", label: "Revision", hint: "To review", icon: ClipboardCheck, color: MENU },
  { key: "feedback", label: "Feedback", hint: "Last 90 days", icon: MessageSquareText, color: GREEN },
];

const OUTCOME_STATES: View[] = [
  { key: "pending", label: "Pending", hint: "Not marked yet", icon: Hourglass, color: MENU },
  { key: "done", label: "Done", hint: "Successful", icon: CircleCheck, color: GREEN },
  { key: "not_done", label: "Not done", hint: "With a reason", icon: CircleX, color: "var(--alert)" },
];
const REVIEW_STATES: View[] = [
  { key: "pending", label: "Pending", hint: "To review", icon: Hourglass, color: MENU },
  { key: "accepted", label: "Accepted", hint: "Approved", icon: CircleCheck, color: GREEN },
  { key: "sent_back", label: "Sent back", hint: "To revise", icon: Undo2, color: "var(--alert)" },
];

const GRID = "gym-fade-in grid gap-4 md:grid-cols-2";

/** What the front desk does about trainers. */
export function ReceptionRemarks() {
  const [picked, setPicked] = React.useState("outcomes");
  const [trainer, setTrainer] = React.useState("");
  const [range, setRange] = React.useState(() => lastDays(30));
  const [state, setState] = React.useState("pending");
  const [kind, setKind] = React.useState<ReviewKind>("plan");
  const [status, setStatus] = React.useState<ReviewStatus | "">("pending");
  const [page, setPage] = React.useState(1);
  const trainers = useTrainerOptions();

  const outcomes = useFetch<Outcomes>("/remarks/outcomes/", { ...range, trainer: trainer || undefined });
  const reviews = useFetch<Reviews>("/remarks/reviews/", { kind, status: status || undefined, trainer: trainer || undefined, page });
  const plans = useFetch<Reviews>("/remarks/reviews/", { kind: "plan" });
  const progress = useFetch<Reviews>("/remarks/reviews/", { kind: "progress" });
  const feedback = useFetch<FeedbackList>("/remarks/feedback/", { trainer: trainer || undefined });

  const view = VIEWS.find((v) => v.key === picked)!;
  const waiting = plans.data && progress.data ? plans.data.summary.pending + progress.data.summary.pending : undefined;
  const counts: Record<string, number | undefined> = { outcomes: outcomes.data?.summary.pending, revision: waiting, feedback: feedback.data?.count };

  const parts = (key: string) => {
    if (key === "outcomes")
      return OUTCOME_STATES.map((s) => ({
        view: s,
        count: outcomes.data?.summary[s.key as keyof Outcomes["summary"]],
        on: picked === key && state === s.key,
        onPick: () => {
          setState(picked === key && state === s.key ? "" : s.key);
          setPicked(key);
        },
      }));
    if (key === "revision")
      return REVIEW_STATES.map((s) => ({
        view: s,
        count: plans.data && progress.data ? plans.data.summary[s.key as ReviewStatus] + progress.data.summary[s.key as ReviewStatus] : undefined,
        on: picked === key && status === s.key,
        onPick: () => {
          setStatus(picked === key && status === s.key ? "" : (s.key as ReviewStatus));
          setPage(1);
          setPicked(key);
        },
      }));
    return undefined;
  };

  return (
    <>
      <h1 className="sr-only">Remark</h1>
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-3">
        {VIEWS.map((v) => (
          <ClassTile key={v.key} view={v} count={counts[v.key]} parts={parts(v.key)} on={picked === v.key} onPick={() => setPicked(v.key)} />
        ))}
      </div>

      <Divider />

      {picked === "outcomes" && (
        <OutcomeList view={view} data={outcomes} state={state}>
          <FilterBar>
            <TrainerFilter value={trainer} onChange={(v) => { setTrainer(v); setPage(1); }} options={trainers} />
            <DateFilters range={range} setRange={setRange} />
          </FilterBar>
        </OutcomeList>
      )}
      {picked === "revision" && (
        <ReviewList
          view={view}
          data={reviews}
          setPage={setPage}
          onDecided={() => {
            reviews.reload();
            plans.reload();
            progress.reload();
          }}
        >
          <FilterBar className="sm:grid-cols-2">
            <TrainerFilter value={trainer} onChange={(v) => { setTrainer(v); setPage(1); }} options={trainers} />
            <Filter icon={FileText} label="What">
              <Combobox
                label="What to review"
                className="h-10 w-full"
                value={kind}
                onChange={(v) => { setKind(v as ReviewKind); setPage(1); }}
                options={[
                  { value: "plan", label: "Workout plans", hint: plans.data ? `${plans.data.summary.pending} pending` : undefined },
                  { value: "progress", label: "Progress entries", hint: progress.data ? `${progress.data.summary.pending} pending` : undefined },
                ]}
              />
            </Filter>
          </FilterBar>
        </ReviewList>
      )}
      {picked === "feedback" && (
        <FeedbackPanel view={view} data={feedback} trainers={trainers}>
          <FilterBar className="">
            <TrainerFilter value={trainer} onChange={setTrainer} options={trainers} />
          </FilterBar>
        </FeedbackPanel>
      )}
    </>
  );
}

function OutcomeList({ view, data, state, children }: { view: View; data: ReturnType<typeof useFetch<Outcomes>>; state: string; children: React.ReactNode }) {
  const [asking, setAsking] = React.useState<OutcomeRow | null>(null);
  const [confirming, setConfirming] = React.useState<OutcomeRow | null>(null);
  const rows = (data.data?.results ?? []).filter((r) => !state || (state === "pending" ? !r.outcome : r.outcome?.done === (state === "done")));

  async function done(r: OutcomeRow) {
    try {
      await api(`/remarks/outcomes/${r.session}/`, { method: "PUT", body: { done: true } });
      toast.success("Marked done.");
    } finally {
      data.reload(); // also when someone else marked it first
    }
  }

  return (
    <Section view={view} subtitle={!data.data ? "Fetching events and classes…" : `${rows.length} past ${rows.length === 1 ? "event or class" : "events and classes"}`}>
      {children}
      {data.error ? (
        <ErrorBox message={data.error} onRetry={data.reload} />
      ) : !data.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty title={state === "pending" ? "Nothing left to mark" : "Nothing here"} hint="Past events and classes that had a trainer show up here." />
      ) : (
        <ul className={GRID}>
          {rows.map((r) => {
            const o = r.outcome;
            const names = r.trainers.map((t) => t.name).join(", ");
            return (
              <PersonCard
                key={r.session}
                color={!o ? MENU : o.done ? GREEN : "var(--alert)"}
                other={!o || !o.done ? GREEN : MENU}
                mark={CalendarCheck}
                name={r.name}
                line={<span className="truncate">{names}</span>}
                status={!o ? "Pending" : o.done ? "Done" : "Not done"}
                statusIcon={!o ? Hourglass : o.done ? CircleCheck : CircleX}
              >
                <div className="flex flex-wrap gap-2">
                  <span className={CHIP}>
                    <CalendarDays className="size-3.5 shrink-0 text-[var(--tile)]" /> {dateTime(r.starts_at)}
                  </span>
                  <span className={CHIP}>{r.kind === "class" ? "Class" : "Event"}</span>
                  {r.room && (
                    <span className={CHIP}>
                      <MapPin className="size-3.5 shrink-0 text-[var(--other)]" /> {r.room}
                    </span>
                  )}
                </div>
                {o && !o.done && <p className={cn(PANEL, "break-words text-sm")}>{o.reason}</p>}
                {/* An outcome is final, so only an unmarked one has buttons. */}
                {o ? (
                  <p className="mt-auto text-xs text-muted-foreground">
                    Marked {dateTime(o.marked_at)}
                    {o.marked_by_name ? ` by ${o.marked_by_name}` : ""}
                  </p>
                ) : (
                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <Button size="sm" variant="outline" className="gym-press h-10 rounded-xl font-semibold" aria-label={`Mark ${r.name} done`} onClick={() => setConfirming(r)}>
                      <Check /> Done
                    </Button>
                    <Button size="sm" variant="outline" className="gym-press h-10 rounded-xl border-alert/40 text-alert hover:bg-alert/10 hover:text-alert" aria-label={`Mark ${r.name} not done`} onClick={() => setAsking(r)}>
                      <CircleX /> Not done
                    </Button>
                  </div>
                )}
              </PersonCard>
            );
          })}
        </ul>
      )}
      <Dialog open={Boolean(confirming)} onOpenChange={(open) => !open && setConfirming(null)}>
        {confirming && (
          <ConfirmDialog
            icon={CircleCheck}
            title="Mark as done?"
            description={`${confirming.name} · ${dateTime(confirming.starts_at)}. This cannot be changed afterwards.`}
            label="Mark done"
            onClose={() => setConfirming(null)}
            send={() => done(confirming)}
          />
        )}
      </Dialog>
      <Dialog open={Boolean(asking)} onOpenChange={(open) => !open && setAsking(null)}>
        {asking && (
          <ReasonDialog
            title="Not done"
            description={`${asking.name} · ${dateTime(asking.starts_at)}`}
            field="Reason"
            label="Save"
            onClose={() => setAsking(null)}
            send={async (reason) => {
              await api(`/remarks/outcomes/${asking.session}/`, { method: "PUT", body: { done: false, reason } });
              toast.success("Marked not done.");
              data.reload();
            }}
          />
        )}
      </Dialog>
    </Section>
  );
}

/** Asks once more before something that cannot be undone. */
function ConfirmDialog({ icon, title, description, label, onClose, send }: { icon: LucideIcon; title: string; description: string; label: string; onClose: () => void; send: () => Promise<void> }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await send();
      onClose();
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }
  return (
    <DialogBody icon={icon} color={GREEN} title={title} description={description}>
      <form onSubmit={submit} className="grid gap-4">
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label={label} />
      </form>
    </DialogBody>
  );
}

/** One required piece of text, sent on. */
function ReasonDialog({ title, description, field, label, onClose, send }: { title: string; description: string; field: string; label: string; onClose: () => void; send: (text: string) => Promise<void> }) {
  const [text, setText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return setError(`Write the ${field.toLowerCase()} first.`);
    setBusy(true);
    setError(null);
    try {
      await send(text.trim());
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <DialogBody icon={MessageSquareText} color={MENU} title={title} description={description}>
      <form onSubmit={submit} className="grid gap-4">
        <FormRow label={field} htmlFor="remark-text" required>
          <Textarea id="remark-text" rows={4} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
        </FormRow>
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label={label} />
      </form>
    </DialogBody>
  );
}

function summaryOf(r: ReviewRow) {
  const c = r.content;
  if (r.kind === "plan") {
    const days = c.days ?? [];
    return `${days.length} ${days.length === 1 ? "day" : "days"} · ${days.reduce((n, d) => n + (d.exercises?.length ?? 0), 0)} exercises`;
  }
  return [c.weight && `${c.weight} kg`, c.body_fat && `${c.body_fat}% fat`, ...Object.entries(c.measurements ?? {}).map(([k, v]) => `${k} ${v} cm`), c.note].filter(Boolean).join(" · ") || "No values";
}

/** The plan or progress entry in full. */
function Entry({ r }: { r: ReviewRow }) {
  return (
    <DialogBody icon={r.kind === "plan" ? FileText : TrendingUp} color={GREEN} title={r.title} description={`${r.member_name} · by ${r.trainer_name}`}>
      {r.kind === "plan" ? (
        <div className="grid gap-3">
          {r.content.notes && <p className="whitespace-pre-wrap rounded-2xl border bg-muted/40 px-4 py-3 text-sm">{r.content.notes}</p>}
          {(r.content.days ?? []).map((d, i) => (
            <section key={i} className="rounded-2xl border bg-muted/30 p-3">
              <h3 className="text-sm font-bold uppercase tracking-wide">{[d.day, d.name].filter(Boolean).join(" · ")}</h3>
              <ul className="mt-2 grid gap-1 text-sm">
                {(d.exercises ?? []).map((e, j) => (
                  <li key={j} className="flex justify-between gap-3">
                    <span className="min-w-0 break-words">
                      {e.name}
                      {e.note && <span className="block text-xs text-muted-foreground">{e.note}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">{[e.sets && `${e.sets} sets`, e.reps && `${e.reps} reps`].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border bg-muted/40 px-4 py-3 text-sm">{summaryOf(r)}</p>
      )}
    </DialogBody>
  );
}

function ReviewList({ view, data, setPage, onDecided, children }: { view: View; data: ReturnType<typeof useFetch<Reviews>>; setPage: (p: number) => void; onDecided: () => void; children: React.ReactNode }) {
  const [viewing, setViewing] = React.useState<ReviewRow | null>(null);
  const [sending, setSending] = React.useState<ReviewRow | null>(null);
  const [confirming, setConfirming] = React.useState<ReviewRow | null>(null);
  const rows = data.data?.results ?? [];

  async function accept(r: ReviewRow) {
    try {
      await api(`/remarks/reviews/${r.kind}/${r.id}/`, { method: "POST", body: { decision: "accepted" } });
      toast.success("Accepted.");
    } finally {
      onDecided(); // also when someone else decided it first
    }
  }

  return (
    <Section view={view} subtitle={!data.data ? "Fetching trainers' work…" : `${data.data.count} ${data.data.count === 1 ? "entry" : "entries"}`}>
      {children}
      {data.error ? (
        <ErrorBox message={data.error} onRetry={data.reload} />
      ) : !data.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty title="Nothing to review here" hint="Plans and progress entries your trainers write show up here." />
      ) : (
        <>
          <ul className={cn(GRID, data.loading && "opacity-60")}>
            {rows.map((r) => (
              <PersonCard
                key={`${r.kind}${r.id}`}
                color={r.status === "pending" ? MENU : r.status === "accepted" ? GREEN : "var(--alert)"}
                other={r.status === "accepted" ? MENU : GREEN}
                mark={r.kind === "plan" ? FileText : TrendingUp}
                name={r.trainer_name}
                line={<span className="truncate">For {r.member_name} · {date(r.date)}</span>}
                status={STATUS_LABEL[r.status]}
                statusIcon={r.status === "pending" ? Hourglass : r.status === "accepted" ? CircleCheck : Undo2}
              >
                <div className={PANEL}>
                  <p className="break-words font-semibold">{r.title}</p>
                  <p className="line-clamp-2 break-words text-xs text-muted-foreground">{summaryOf(r)}</p>
                </div>
                {r.status === "sent_back" && <p className="break-words text-sm text-muted-foreground">“{r.comment}”</p>}
                <div className="mt-auto flex gap-2">
                  <Button size="sm" variant="outline" className="gym-press h-10 flex-1 rounded-xl" aria-label={`View ${r.title}`} onClick={() => setViewing(r)}>
                    <Eye /> View
                  </Button>
                  {/* A decision is final; the trainer's next edit brings the entry back as pending. */}
                  {r.status === "pending" && (
                    <>
                      <Button size="sm" className="gym-press h-10 flex-1 rounded-xl font-semibold" onClick={() => setConfirming(r)}>
                        <Check /> Accept
                      </Button>
                      <Button size="sm" variant="outline" className="gym-press h-10 flex-1 rounded-xl border-alert/40 text-alert hover:bg-alert/10 hover:text-alert" onClick={() => setSending(r)}>
                        <Undo2 /> Send back
                      </Button>
                    </>
                  )}
                </div>
              </PersonCard>
            ))}
          </ul>
          <Pager page={data.data.page} pages={Math.max(1, Math.ceil(data.data.count / data.data.page_size))} setPage={setPage} count={data.data.count} />
        </>
      )}
      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        {viewing && <Entry r={viewing} />}
      </Dialog>
      <Dialog open={Boolean(confirming)} onOpenChange={(open) => !open && setConfirming(null)}>
        {confirming && (
          <ConfirmDialog
            icon={ClipboardCheck}
            title="Accept this work?"
            description={`${confirming.title} by ${confirming.trainer_name}. It stays accepted unless the trainer changes it.`}
            label="Accept"
            onClose={() => setConfirming(null)}
            send={() => accept(confirming)}
          />
        )}
      </Dialog>
      <Dialog open={Boolean(sending)} onOpenChange={(open) => !open && setSending(null)}>
        {sending && (
          <ReasonDialog
            title="Send back"
            description={`${sending.title} · ${sending.trainer_name}`}
            field="Comment"
            label="Send back"
            onClose={() => setSending(null)}
            send={async (comment) => {
              await api(`/remarks/reviews/${sending.kind}/${sending.id}/`, { method: "POST", body: { decision: "sent_back", comment } });
              toast.success("Sent back to the trainer.");
              onDecided();
            }}
          />
        )}
      </Dialog>
    </Section>
  );
}

function FeedbackPanel({ view, data, trainers, children }: { view: View; data: ReturnType<typeof useFetch<FeedbackList>>; trainers: { value: string; label: string }[]; children: React.ReactNode }) {
  const [writing, setWriting] = React.useState(false);
  const rows = data.data?.results ?? [];
  return (
    <Section
      view={view}
      subtitle={!data.data ? "Fetching feedback…" : `${rows.length} ${rows.length === 1 ? "note" : "notes"}`}
      tools={
        <Button className="gym-press h-11 rounded-xl px-5 font-semibold max-sm:w-full" onClick={() => setWriting(true)}>
          <Plus /> New feedback
        </Button>
      }
    >
      {children}
      {data.error ? (
        <ErrorBox message={data.error} onRetry={data.reload} />
      ) : !data.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty title="No feedback yet" hint="What you write to a trainer is kept here, and the manager can read it." />
      ) : (
        <ul className={GRID}>
          {rows.map((f) => (
            <PersonCard
              key={f.id}
              color={f.acknowledged_at ? GREEN : MENU}
              other={f.acknowledged_at ? MENU : GREEN}
              mark={MessageSquareText}
              name={f.trainer_name}
              line={<span className="truncate">{dateTime(f.created_at)}{f.author_name ? ` · ${f.author_name}` : ""}</span>}
              status={f.acknowledged_at ? "Seen" : "Sent"}
              statusIcon={f.acknowledged_at ? CircleCheck : Send}
            >
              <p className={cn(PANEL, "whitespace-pre-wrap break-words text-sm")}>{f.message}</p>
            </PersonCard>
          ))}
        </ul>
      )}
      <Dialog open={writing} onOpenChange={setWriting}>
        {writing && <NewFeedback trainers={trainers.slice(1)} onClose={() => setWriting(false)} onSent={data.reload} />}
      </Dialog>
    </Section>
  );
}

function NewFeedback({ trainers, onClose, onSent }: { trainers: { value: string; label: string }[]; onClose: () => void; onSent: () => void }) {
  const [trainer, setTrainer] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!trainer || !message.trim()) return setError("Choose a trainer and write the feedback.");
    setBusy(true);
    setError(null);
    try {
      await api("/remarks/feedback/", { method: "POST", body: { trainer: Number(trainer), message: message.trim() } });
      toast.success("Feedback sent.");
      onSent();
      onClose();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <DialogBody icon={MessageSquareText} color={GREEN} title="New feedback" description="The trainer is told, and the manager can read it.">
      <form onSubmit={submit} className="grid gap-4">
        <FormRow label="Trainer" htmlFor="fb-trainer" required>
          <Combobox id="fb-trainer" label="Trainer" className="h-11 w-full" value={trainer} onChange={setTrainer} options={trainers} placeholder="Choose a trainer" />
        </FormRow>
        <FormRow label="Feedback" htmlFor="fb-message" required>
          <Textarea id="fb-message" rows={5} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
        </FormRow>
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label="Send" busyLabel="Sending…" />
      </form>
    </DialogBody>
  );
}
