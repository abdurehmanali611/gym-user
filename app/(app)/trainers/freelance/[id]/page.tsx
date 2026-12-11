"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { BellRing, CalendarCheck, CalendarDays, Fingerprint, Handshake, Hourglass, Info, Pencil, Play, Repeat, Smartphone, Snowflake, Trash2, UserRound, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EditTrainer } from "@/components/app/trainers/freelance";
import { TrainerEnding, type Ending } from "@/components/app/trainers/freelance-actions";
import { ATTENDANCE_DAYS, DoorAttendance } from "@/components/app/trainers/door-attendance";
import { TrainerProfile } from "@/components/app/trainers/profile";
import { Count, Figure, GREEN, InfoList, Panel, PersonTile, Records, Ring, Timeline, WARM } from "@/components/app/trainers/showcase";
import { Divider, ErrorBox, Loading, NoAccess, StatusBadge } from "@/components/app/ui-bits";
import { useAll, useFetch } from "@/hooks/use-fetch";
import { api, errMsg } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date, money, titleCase } from "@/lib/format";
import type { FreelanceClient, Freelancer, PaymentRequest } from "@/lib/types";


const sum = (rows: PaymentRequest[]) => money(rows.reduce((n, r) => n + Number(r.amount_due), 0).toFixed(2));

/** A freelance trainer: their visits, what they pay for the space, their clients and terms. */
export default function FreelanceTrainerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { can } = useAuth();
  const allowed = can("freelancers");
  const trainer = useFetch<Freelancer>(allowed ? `/freelancers/${id}/` : null);
  const t = trainer.data;
  const clients = useAll<FreelanceClient>(allowed ? "/freelance-clients/" : null, { trainer: id });
  const payments = useAll<PaymentRequest>(allowed && can("payments") ? "/payment-requests/" : null, { freelancer: id });
  const [editing, setEditing] = React.useState(false);
  const [ask, setAsk] = React.useState<{ trainer: Freelancer; kind: Ending } | null>(null);
  const [waking, setWaking] = React.useState(false);

  if (!allowed) return <NoAccess />;
  if (trainer.error) return <ErrorBox message={trainer.error} onRetry={trainer.reload} />;
  if (!t) return <Loading />;

  const frozen = t.link_status === "active" && t.status === "inactive";
  const fee = t.instruction;

  async function reactivate() {
    setWaking(true);
    try {
      await api(`/freelancers/${id}/`, { method: "PATCH", body: { status: "active" } });
      toast.success("Trainer reactivated.");
      trainer.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setWaking(false);
    }
  }

  const history = [...(payments.data ?? [])].sort((a, b) => (b.due_date ?? b.created_at).localeCompare(a.due_date ?? a.created_at));
  const paid = history.filter((p) => p.status === "approved");
  const open = history.filter((p) => p.status === "due" || p.status === "submitted");
  const roster = clients.data ?? [];

  const total = (rows: PaymentRequest[]) => rows.reduce((n, r) => n + Number(r.amount_due), 0);
  const owed = total(paid) + total(open);
  const paidShare = owed ? Math.round((total(paid) / owed) * 100) : 0;

  return (
    <>
      <TrainerProfile
        name={t.full_name}
        phone={t.phone}
        kind="Freelance trainer"
        kindIcon={Handshake}
        color={WARM}
        badge={<StatusBadge status={frozen ? "frozen" : t.link_status} />}
        facts={[
          { label: "Clients", value: t.client_count, icon: Users },
          { label: "Machine ID", value: t.machine_id ? `#${t.machine_id}` : "—", icon: Fingerprint },
          { label: fee ? `Space fee · ${titleCase(fee.billing_cycle)}` : "Space fee", value: fee ? money(fee.amount) : "Not set", icon: Wallet },
          { label: "Working here since", value: t.joined_on ? date(t.joined_on) : "—", icon: CalendarDays },
        ]}
        actions={
          <>
            {can("freelancers", "edit") && (
              <Button variant="outline" className="gym-press h-11 rounded-xl bg-background/70 backdrop-blur" onClick={() => setEditing(true)}>
                <Pencil /> Edit
              </Button>
            )}
            {can("freelancers", "edit") && t.link_status === "active" && !frozen && (
              <Button variant="outline" className="gym-press h-11 rounded-xl bg-background/70 backdrop-blur" onClick={() => setAsk({ trainer: t, kind: "freeze" })}>
                <Snowflake /> Freeze
              </Button>
            )}
            {can("freelancers", "edit") && frozen && (
              <Button variant="outline" className="gym-press h-11 rounded-xl bg-background/70 backdrop-blur text-success hover:text-success" disabled={waking} onClick={reactivate}>
                <Play /> Reactivate
              </Button>
            )}
            {can("freelancers", "delete") && (
              <Button variant="outline" className="gym-press h-11 rounded-xl bg-background/70 backdrop-blur border-alert/40 text-alert hover:bg-alert/10 hover:text-alert" onClick={() => setAsk({ trainer: t, kind: "delete" })}>
                <Trash2 /> Delete
              </Button>
            )}
          </>
        }
      />

      <Divider />

      {/* The agreement and clients on the left, activity on the right; each column flows on its own. */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5 lg:grid-cols-2 lg:items-start xl:flex xl:flex-col xl:items-stretch xl:*:last:flex-1">
          <Panel title="Terms" subtitle="The agreement with the gym" icon={Info} color={WARM}>
            <InfoList
              items={[
                { icon: Repeat, label: "Billing", value: fee ? titleCase(fee.billing_cycle) : "Not set" },
                { icon: Wallet, label: "Pays", value: fee ? (fee.is_prepayment ? "In advance" : "Afterwards") : "—" },
                { icon: BellRing, label: "Reminded", value: fee ? `${fee.start_ask_days} days before` : "—" },
                { icon: Hourglass, label: "Grace", value: fee ? `${fee.grace_days} days` : "—" },
                { icon: Smartphone, label: "Trainer app", value: t.trainer_ref ? "Linked" : "Not linked" },
                { icon: Fingerprint, label: "Consent", value: t.biometric_consent ? "Given" : "Not given" },
                { icon: CalendarDays, label: "Registered", value: date(t.created_at.slice(0, 10)) },
              ]}
            />
          </Panel>
          <Panel title="Clients" subtitle="Who they train here" icon={Users} color={GREEN} aside={clients.data && <Count value={roster.length} label={roster.length === 1 ? "client" : "clients"} />}>
            <Records state={clients} count={roster.length} icon={UserRound} empty="No clients" hint="Clients synced from the trainer app appear here.">
              <ul className="grid max-h-[34rem] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 xl:grid-cols-2">
                {roster.map((c) => (
                  <PersonTile
                    key={c.id}
                    name={c.full_name}
                    line={c.machine_id ? `Machine ID #${c.machine_id}` : "No machine ID"}
                    color={c.allowed === null ? "var(--money)" : c.allowed ? "var(--success)" : "var(--alert)"}
                    tag={c.allowed === null ? <StatusBadge status="pending" label="Not synced" /> : <StatusBadge status={c.allowed ? "allowed" : "denied"} />}
                  />
                ))}
              </ul>
            </Records>
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-5 xl:*:last:flex-1">
          {can("door") && (
            <Panel title="Attendance" subtitle={`Their visits over the last ${ATTENDANCE_DAYS} days`} icon={CalendarCheck} color={GREEN}>
              <DoorAttendance machineId={t.machine_id} noId="Visits are recorded once this trainer has a machine ID on the door." />
            </Panel>
          )}
          {can("payments") && (
            <Panel title="Payment history" subtitle="Space fee payments" icon={Wallet} color={WARM} aside={payments.data && <Count value={history.length} label={history.length === 1 ? "payment" : "payments"} />}>
              <Records state={payments} count={history.length} icon={Wallet} empty="No payments yet" hint="Space fee payments appear here.">
                <div className="mb-6 grid items-center gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
                  <Ring value={paidShare} label="Paid up" color={GREEN} />
                  <div className="grid gap-3">
                    <Figure label="Paid in all" value={sum(paid)} color={GREEN} />
                    <Figure label="Still open" value={sum(open)} />
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto pr-1">
                  <Timeline
                    items={history.map((p) => ({
                      key: p.id,
                      icon: Wallet,
                      title: money(p.amount_due),
                      detail: [p.period_start && p.period_end ? `${date(p.period_start)} – ${date(p.period_end)}` : p.due_date ? `Due ${date(p.due_date)}` : "", p.method ? titleCase(p.method) : "", p.reference].filter(Boolean).join(" · "),
                      end: <StatusBadge status={p.status} />,
                    }))}
                  />
                </div>
              </Records>
            </Panel>
          )}
        </div>
      </div>

      <Dialog open={editing} onOpenChange={setEditing}>
        {editing && <EditTrainer trainer={t} onClose={() => setEditing(false)} onSaved={trainer.reload} />}
      </Dialog>
      <TrainerEnding ask={ask} onClose={() => setAsk(null)} onDone={() => (ask?.kind === "delete" ? router.replace("/trainers") : trainer.reload())} />
    </>
  );
}
