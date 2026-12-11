"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { BellRing, Cake, CalendarClock, CalendarDays, ClipboardList, FilePlus2, Fingerprint, Hourglass, IdCard, KeyRound, LayoutList, Pencil, Play, ReceiptText, Repeat, ScanFace, Smartphone, Snowflake, StickyNote, Trash2, UserMinus, UserRound, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Divider, ErrorBox, Loading, NoAccess, StatusBadge, Tone } from "@/components/app/ui-bits";
import { InstructionDialog } from "@/components/app/instruction-dialog";
import { MemberEnding, type Ending } from "@/components/app/members/member-actions";
import { MemberDialog } from "@/components/app/members/member-dialog";
import { MembershipPanel } from "@/components/app/members/membership-panel";
import { DialogBody } from "@/components/app/section-kit";
import { useIssueCredentials, useResetPassword } from "@/components/app/credentials-dialog";
import { ProgressLog, WorkoutPlans } from "@/components/app/training";
import { TrainerCard } from "@/components/app/trainer-card";
import { CHIP, TrainerProfile } from "@/components/app/trainers/profile";
import { GREEN, Hollow, InfoList, Panel, Records, Timeline, WARM } from "@/components/app/trainers/showcase";
import { useAuth } from "@/lib/auth";
import { useFetch } from "@/hooks/use-fetch";
import { api, errMsg, type Page } from "@/lib/api";
import { date, dateTime, money, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Instruction, Member, PaymentRequest, PaymentStatus } from "@/lib/types";

const METHOD = (m: string) => (m === "cbe" ? "CBE" : titleCase(m));
const EDIT = "gym-press h-11 rounded-xl px-4 font-semibold max-sm:flex-1";

export default function MemberDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const allowed = can("members");
  const member = useFetch<Member>(allowed ? `/members/${id}/` : null);
  const status = useFetch<PaymentStatus>(allowed ? `/members/${id}/payment-status/` : null);
  const instr = useFetch<Page<Instruction>>(can("instructions") ? "/payment-instructions/" : null, { member: id });
  const reqs = useFetch<Page<PaymentRequest>>(can("payments") ? "/payment-requests/" : null, { member: id });
  const [editOpen, setEditOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [ending, setEnding] = React.useState<Ending | null>(null);
  const router = useRouter();
  const cred = useIssueCredentials(Number(id), member.reload);
  const reset = useResetPassword(Number(id));
  const [resetting, setResetting] = React.useState(false);

  if (!allowed) return <NoAccess />;
  if (member.loading && !member.data) return <Loading />;
  if (member.error || !member.data) return <ErrorBox message={member.error ?? "Member not found."} onRetry={member.reload} />;
  const m = member.data;
  const instruction = instr.data?.results[0] ?? null;
  const st = status.data?.status as Record<string, string | number | boolean | null> | undefined;
  // With no payment instruction, the server sends only whether the door is blocked: there is no phase.
  const unset = Boolean(st && (st.needs_setup || !st.phase));

  const requests = reqs.data?.results ?? [];
  const daysLeft = typeof st?.days_left === "number" ? st.days_left : null;
  const overdue = daysLeft !== null && daysLeft < 0;

  async function setMemberStatus(next: "active" | "frozen") {
    setBusy(true);
    try {
      await api(`/members/${id}/`, { method: "PATCH", body: { status: next } });
      toast.success(next === "frozen" ? "Membership frozen." : "Membership reactivated.");
      member.reload();
      status.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    setBusy(true);
    try {
      await api("/payment-requests/generate/", { method: "POST", body: { member: Number(id) } });
      toast.success("Payment request generated.");
      reqs.reload();
      status.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TrainerProfile
        back={{ href: "/members", label: "All members" }}
        name={m.full_name}
        photo={m.photo_url || undefined}
        phone={m.phone}
        kind="Member"
        kindIcon={UserRound}
        color={GREEN}
        badge={
          <>
            <StatusBadge status={m.status} />
            <span className={CHIP}>
              <CalendarDays className="size-4 text-primary" /> Joined {date(m.joined_on)}
            </span>
          </>
        }
        toolbar={
          (can("members", "edit") || can("members", "delete")) && (
            <>
              {can("members", "edit") && (
                <>
                  <Button className={EDIT} onClick={() => setEditing(true)}>
                    <Pencil /> Edit details
                  </Button>
                  {m.status === "active" ? (
                    <Button variant="outline" className={cn(EDIT, "border-info/35 bg-info/10 text-info hover:bg-info/20 hover:text-info")} disabled={busy} onClick={() => setMemberStatus("frozen")}>
                      <Snowflake /> Freeze membership
                    </Button>
                  ) : (
                    <Button variant="outline" className={cn(EDIT, "border-success/35 bg-success/10 text-success hover:bg-success/20 hover:text-success")} disabled={busy} onClick={() => setMemberStatus("active")}>
                      <Play /> Reactivate
                    </Button>
                  )}
                  {m.status !== "inactive" && (
                    <Button variant="outline" className={cn(EDIT, "border-orange/35 bg-orange/10 text-orange hover:bg-orange/20 hover:text-orange")} onClick={() => setEnding("deactivate")}>
                      <UserMinus /> Deactivate
                    </Button>
                  )}
                  {!m.has_login ? (
                    <Button variant="outline" className={cn(EDIT, "border-people/35 bg-people/10 text-people hover:bg-people/20 hover:text-people")} disabled={cred.busy} onClick={cred.issue}>
                      <KeyRound /> Issue login
                    </Button>
                  ) : (
                    <Button variant="outline" className={cn(EDIT, "border-people/35 bg-people/10 text-people hover:bg-people/20 hover:text-people")} disabled={reset.busy} onClick={() => setResetting(true)}>
                      <KeyRound /> Reset password
                    </Button>
                  )}
                </>
              )}
              {can("members", "delete") && (
                <Button variant="outline" className={cn(EDIT, "border-alert/35 bg-alert/10 text-alert hover:bg-alert/20 hover:text-alert sm:ml-auto")} onClick={() => setEnding("delete")}>
                  <Trash2 /> Delete
                </Button>
              )}
            </>
          )
        }
        facts={[
          { label: "Plan", value: m.plan_name ?? "No plan", icon: LayoutList },
          { label: overdue ? "Days overdue" : "Days left", value: !st ? "…" : daysLeft === null ? "—" : Math.abs(daysLeft), icon: CalendarClock },
          { label: instruction ? `Fee · ${titleCase(instruction.billing_cycle)}` : "Fee", value: instruction ? money(instruction.amount) : "Not set", icon: Wallet },
          { label: "Machine ID", value: `#${m.machine_id}`, icon: Fingerprint },
        ]}
      />

      <Divider />

      {/* Who they are on the left, their money and training on the right; each column flows on its own. */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5 lg:grid-cols-2 lg:items-start xl:flex xl:flex-col xl:items-stretch xl:*:last:flex-1">
          <Panel title="About" subtitle="Personal details" icon={IdCard} color={WARM}>
            <InfoList
              items={[
                { icon: UserRound, label: "Gender", value: m.gender ? titleCase(m.gender) : "—" },
                { icon: Cake, label: "Born", value: date(m.birth_date) },
                { icon: ScanFace, label: "Biometrics", value: <Tone tone={m.biometric_consent ? "success" : "warning"}>{m.biometric_consent ? "Consented" : "No consent"}</Tone> },
                { icon: Smartphone, label: "App login", value: <Tone tone={m.has_login ? "info" : "muted"}>{m.has_login ? "Issued" : "Not issued"}</Tone> },
              ]}
            />
            {m.notes && (
              <p className="mt-3 flex gap-2.5 rounded-2xl bg-[color-mix(in_oklab,var(--tile)_12%,transparent)] px-3.5 py-3 text-sm">
                <StickyNote className="mt-0.5 size-4 shrink-0 text-[var(--tile)]" /> <span className="min-w-0 break-words">{m.notes}</span>
              </p>
            )}
          </Panel>

          <Panel
            title="Billing"
            subtitle="How they are asked to pay"
            icon={ClipboardList}
            color={GREEN}
            aside={
              (can("instructions", "edit") || can("instructions", "create")) && (
                <Button size="sm" variant="outline" className="gym-press h-9 rounded-xl" onClick={() => setEditOpen(true)}>
                  <Pencil /> {instruction ? "Edit" : "Set up"}
                </Button>
              )
            }
          >
            {instr.loading && !instr.data ? (
              <Loading compact />
            ) : instr.error ? (
              <ErrorBox message={instr.error} onRetry={instr.reload} />
            ) : instruction ? (
              <>
                <InfoList
                  items={[
                    { icon: Repeat, label: "Cycle", value: titleCase(instruction.billing_cycle) },
                    { icon: Wallet, label: "Amount", value: money(instruction.amount) },
                    { icon: ReceiptText, label: "Prepaid", value: instruction.is_prepayment ? "Yes" : "No" },
                    { icon: BellRing, label: "Ask days", value: instruction.start_ask_days },
                    { icon: Hourglass, label: "Grace days", value: instruction.grace_days },
                  ]}
                />
                {instruction.periods.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Periods</p>
                    {instruction.periods.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[color-mix(in_oklab,var(--tile)_10%,transparent)] px-3 py-2 text-xs">
                        <span>
                          {date(p.start_date)} – {date(p.end_date)}
                        </span>
                        <span className="flex items-center gap-2 font-semibold">
                          {money(p.amount)} <Tone tone={p.is_trial ? "info" : "warning"}>{p.is_trial ? "Trial" : "Discount"}</Tone>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <Hollow icon={ClipboardList} title="No instruction set" hint="Set one up so payments can be requested." />
            )}
          </Panel>


          {can("payments") && (
            <Panel
              title="Payment requests"
              subtitle="Newest first"
              icon={ReceiptText}
              color={WARM}
              aside={
                can("payments", "create") && (
                  <Button size="sm" className="gym-press h-9 rounded-xl font-semibold" disabled={busy} onClick={generate}>
                    <FilePlus2 /> Generate request
                  </Button>
                )
              }
            >
              <Records state={reqs} count={requests.length} icon={ReceiptText} empty="No payment requests yet">
                <div tabIndex={0} role="region" aria-label="Payment requests list" className="max-h-96 overflow-y-auto overscroll-contain rounded-2xl outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-scrollbar]:hidden">
                  <Timeline
                    items={requests.map((r) => ({
                      key: r.id,
                      icon: ReceiptText,
                      title: money(r.amount_due),
                      detail: [
                        r.period_start ? `${date(r.period_start)} – ${date(r.period_end)}` : "",
                        r.method ? METHOD(r.method) : "",
                        r.reference,
                        r.decided_at ? `Decided ${dateTime(r.decided_at)}${r.decided_by_name ? ` by ${r.decided_by_name}` : ""}` : "",
                      ]
                        .filter(Boolean)
                        .join(" · "),
                      end: <StatusBadge status={r.status} />,
                    }))}
                  />
                </div>
              </Records>
            </Panel>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5 xl:*:last:flex-1">
          <MembershipPanel status={status} plan={m.plan_name} />

          {can("workouts") && (
            <>
              <TrainerCard member={m} canAssign={can("members", "edit")} onChanged={member.reload} />
              <WorkoutPlans memberId={m.id} />
            </>
          )}
        </div>
      </div>

      {/* The measurements table needs the full width. */}
      {can("workouts") && (
        <div className="mt-5">
          <ProgressLog memberId={m.id} />
        </div>
      )}

      <InstructionDialog
        member={m}
        instruction={instruction}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={() => {
          instr.reload();
          status.reload();
        }}
      />
      <MemberDialog
        open={editing}
        onOpenChange={setEditing}
        member={m}
        onSaved={() => {
          member.reload();
          status.reload();
          instr.reload();
          reqs.reload();
        }}
      />
      <MemberEnding
        ask={ending ? { member: m, kind: ending } : null}
        onClose={() => setEnding(null)}
        onDone={(kind) => {
          if (kind === "delete") return router.replace("/members");
          member.reload();
          status.reload();
          reqs.reload();
        }}
      />
      {cred.dialog}
      {reset.dialog}
      <Dialog open={resetting} onOpenChange={setResetting}>
        <DialogBody icon={KeyRound} color="var(--info)" title="Reset password" description="Makes a new temporary password. The current one stops working right away.">
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={() => setResetting(false)}>
              Cancel
            </Button>
            <Button type="button" className="gym-press h-11 rounded-xl font-semibold" disabled={reset.busy} onClick={() => { setResetting(false); reset.reset(); }}>
              <KeyRound /> Reset password
            </Button>
          </div>
        </DialogBody>
      </Dialog>
    </>
  );
}
