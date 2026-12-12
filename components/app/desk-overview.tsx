"use client";

import * as React from "react";
import Link from "next/link";
import { differenceInCalendarDays, format, parseISO, subDays } from "date-fns";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, CalendarDays, ChartColumn, ChartPie, CircleCheck, Hourglass, Layers, ClipboardList, DoorClosed, DoorOpen, Megaphone, Phone, ScanLine, Timer, UserPlus, Users, Wallet, type LucideIcon } from "lucide-react";
import { axis, Card, cursor, Donut, Key, Nothing, PALETTE, Shares, tint, tooltip } from "@/components/app/chart-bits";
import { reasonLabel } from "@/components/app/door/shared";
import { Kpi } from "@/components/app/main-kpis";
import { PersonAvatar } from "@/components/app/section-kit";
import { Divider, ErrorBox, Loading, StatusBadge } from "@/components/app/ui-bits";
import { useAll, type FetchState } from "@/hooks/use-fetch";
import { useAuth } from "@/lib/auth";
import { STATUS_COLOR } from "@/lib/member-look";
import { ago, isoDay, money, timeOnly, titleCase } from "@/lib/format";
import type { Announcement, ClassSession, DoorEvent, Member, PaymentRequest, WalkIn } from "@/lib/types";

const SHOWN = 5;

const total = (rows: { amount_due: string }[]) => rows.reduce((n, r) => n + Number(r.amount_due), 0).toFixed(2);
const method = (m: string) => (m === "cbe" ? "CBE" : m ? titleCase(m) : "No method");

/** "2 h 05 m left" until a moment. */
function left(until: string, now: number) {
  const minutes = Math.max(0, Math.floor((parseISO(until).getTime() - now) / 60000));
  const h = Math.floor(minutes / 60);
  return h ? `${h} h ${String(minutes % 60).padStart(2, "0")} m left` : `${minutes} m left`;
}

/** How far a due date is from today, in words and in colour. */
function dueIn(day: string | null, today: Date) {
  if (!day) return { text: "No due date", color: "var(--info)", late: false };
  const n = differenceInCalendarDays(parseISO(day), today);
  if (n < 0) return { text: `${-n} ${n === -1 ? "day" : "days"} overdue`, color: "var(--alert)", late: true };
  if (n === 0) return { text: "Due today", color: "var(--orange)", late: false };
  return { text: `Due in ${n} ${n === 1 ? "day" : "days"}`, color: n <= 3 ? "var(--money)" : "var(--info)", late: false };
}

/** A card body that is loading, failed, empty or a list, with the way to the full page under it. */
function Listing<T>({ state, rows, icon, empty, href, more, children }: { state: FetchState<T[]>; rows: T[]; icon: LucideIcon; empty: string; href: string; more: string; children: (row: T, i: number) => React.ReactNode }) {
  return (
    <div className="flex h-[calc(100%-3.25rem)] flex-col gap-3">
      {state.error ? (
        <ErrorBox message={state.error} onRetry={state.reload} />
      ) : !state.data ? (
        <Loading compact />
      ) : rows.length === 0 ? (
        <Nothing icon={icon} text={empty} />
      ) : (
        <ul className="gym-fade-in grid content-start gap-2">{rows.slice(0, SHOWN).map(children)}</ul>
      )}
      <Link href={href} className="mt-auto inline-flex w-fit items-center gap-1 rounded text-sm font-semibold text-[var(--tile)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
        {more} <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

/** One line of a card: who or what, a detail under it, and a figure on the right. */
function Row({ color, href, lead, title, detail, value, note, extra }: { color: string; href: string; lead: React.ReactNode; title: string; detail: React.ReactNode; value: React.ReactNode; note?: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <li style={tint(color)} className="gym-row relative flex min-w-0 items-center gap-3 rounded-2xl p-3">
      {lead}
      <span className="min-w-0 flex-1">
        {/* the whole row is the link; anything else on it sits above */}
        <Link href={href} className="line-clamp-2 break-words text-sm font-semibold leading-snug outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring">
          {title}
        </Link>
        <span className="block truncate text-xs text-muted-foreground">{detail}</span>
      </span>
      {extra}
      <span className="shrink-0 text-right">
        <span className="block text-sm font-semibold tabular-nums">{value}</span>
        {note && <span className="block text-xs font-semibold text-[var(--tile)]">{note}</span>}
      </span>
    </li>
  );
}

const Dot = ({ icon: Icon }: { icon: LucideIcon }) => (
  <span className="gym-dot grid size-10 shrink-0 place-items-center rounded-xl">
    <Icon className="size-4.5" />
  </span>
);

/** The front desk's day: who is waiting, who owes, who came in and what is on. */
export function DeskOverview() {
  const { can } = useAuth();
  const [today] = React.useState(() => new Date());
  const day = isoDay(today);
  const [now, setNow] = React.useState(() => Date.now());

  const seePayments = can("payments");
  const seeWalkins = can("walkins");
  const seeDoor = can("door");
  const seeMembers = can("members");
  const seeClasses = can("classes");
  const seeNews = can("announcements");

  const waiting = useAll<PaymentRequest>(seePayments ? "/payment-requests/" : null, { status: "submitted" });
  const dues = useAll<PaymentRequest>(seePayments ? "/payment-requests/" : null, { status: "due" });
  const walkins = useAll<WalkIn>(seeWalkins ? "/walk-ins/" : null, { valid: 1 });
  const scans = useAll<DoorEvent>(seeDoor ? "/door/events/" : null, { from: day, to: day });
  const members = useAll<Member>(seeMembers ? "/members/" : null);
  const classes = useAll<ClassSession>(seeClasses ? "/class-sessions/" : null, { from: day, to: day });
  const news = useAll<Announcement>(seeNews ? "/announcements/feed/" : null);

  // What changes by itself at the desk is read again every minute.
  const refresh = React.useRef(() => {});
  React.useEffect(() => {
    refresh.current = () => {
      setNow(Date.now());
      waiting.reload();
      walkins.reload();
      scans.reload();
    };
  });
  React.useEffect(() => {
    const t = setInterval(() => refresh.current(), 60000);
    return () => clearInterval(t);
  }, []);

  const asking = [...(waiting.data ?? [])].sort((a, b) => (a.submitted_at ?? "").localeCompare(b.submitted_at ?? ""));
  const owing = [...(dues.data ?? [])].sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const overdue = owing.filter((r) => dueIn(r.due_date, today).late).length;
  const inside = (walkins.data ?? []).filter((w) => parseISO(w.valid_until).getTime() > now).sort((a, b) => a.valid_until.localeCompare(b.valid_until));
  const events = scans.data ?? [];
  const let_in = events.filter((e) => e.result === "allow").length;
  const refused = events.length - let_in;
  const joined = [...(members.data ?? [])].sort((a, b) => b.joined_on.localeCompare(a.joined_on) || b.created_at.localeCompare(a.created_at));
  const joinedToday = joined.filter((m) => m.joined_on === day).length;
  const sessions = [...(classes.data ?? [])].filter((s) => s.status === "scheduled").sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const coming = sessions.filter((s) => parseISO(s.ends_at).getTime() > now);
  const notices = [...(news.data ?? [])].filter((a) => !a.is_expired).sort((a, b) => b.published_at.localeCompare(a.published_at));

  const hours = new Map<number, { allowed: number; denied: number }>();
  for (const e of events) {
    const h = parseISO(e.occurred_at).getHours();
    const slot = hours.get(h) ?? { allowed: 0, denied: 0 };
    slot[e.result === "allow" ? "allowed" : "denied"] += 1;
    hours.set(h, slot);
  }
  const first = hours.size ? Math.max(0, Math.min(...hours.keys()) - 1) : 0;
  const last = hours.size ? Math.min(23, Math.max(...hours.keys()) + 1) : -1;
  const traffic = Array.from({ length: last - first + 1 }, (_, i) => ({ label: `${String(first + i).padStart(2, "0")}:00`, ...(hours.get(first + i) ?? { allowed: 0, denied: 0 }) }));

  // The fortnight up to today, one point a day.
  const fortnight = Array.from({ length: 14 }, (_, i) => subDays(today, 13 - i));
  const registered = fortnight.map((d) => ({ label: format(d, "d MMM"), joined: joined.filter((m) => m.joined_on === isoDay(d)).length }));
  const statuses = (["active", "frozen", "inactive"] as const).map((k) => ({ name: titleCase(k), value: joined.filter((m) => m.status === k).length, color: STATUS_COLOR[k] }));
  const planCount = new Map<string, number>();
  for (const m of joined) if (m.status === "active") planCount.set(m.plan_name ?? "No plan", (planCount.get(m.plan_name ?? "No plan") ?? 0) + 1);
  const plans = [...planCount]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, value], i) => ({ name, value, color: PALETTE[(i + 1) % PALETTE.length] }));
  const urgency = [
    { name: "Overdue", color: "var(--alert)", test: (n: number) => n < 0 },
    { name: "Due today", color: "var(--orange)", test: (n: number) => n === 0 },
    { name: "Next 3 days", color: "var(--money)", test: (n: number) => n >= 1 && n <= 3 },
    { name: "Later", color: "var(--info)", test: (n: number) => n > 3 },
  ].map(({ name, color, test }) => ({ name, color, value: owing.filter((r) => r.due_date && test(differenceInCalendarDays(parseISO(r.due_date), today))).length }));
  const results = [
    { name: "Let in", value: let_in, color: "var(--success)" },
    { name: "Refused", value: refused, color: "var(--alert)" },
  ];

  /** A card body that waits for its figures before drawing them. */
  const drawn = (s: FetchState<unknown[]>, body: () => React.ReactNode) => (s.error ? <ErrorBox message={s.error} onRetry={s.reload} /> : !s.data ? <Loading compact /> : body());

  /** A figure that has not arrived yet shows as a dash, not as zero. */
  const figure = (s: FetchState<unknown[]>, n: React.ReactNode) => (s.data ? n : s.error ? "—" : "…");

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Overview</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        {seeMembers && (
          <Kpi
            href="/members"
            label="Total members"
            note="Everyone registered at this branch"
            value={figure(members, members.data?.length.toLocaleString("en-US"))}
            icon={Users}
            color="var(--primary)"
            parts={[
              { label: "Joined today", value: figure(members, joinedToday) },
              ...(seeDoor ? [{ label: "Entries today", value: figure(scans, let_in) }] : []),
              ...(seeClasses ? [{ label: "On today", value: figure(classes, sessions.length) }] : []),
            ]}
          />
        )}
        {seePayments && (
          <Kpi
            href="/payments"
            label="Waiting approval"
            note={asking.length ? `${money(total(asking))} to check` : "Nothing to check"}
            value={figure(waiting, asking.length)}
            icon={Wallet}
            color="var(--money)"
            parts={[
              { label: "Dues", value: figure(dues, owing.length) },
              { label: "Overdue", value: figure(dues, overdue) },
              ...(seeWalkins ? [{ label: "Walk-ins now", value: figure(walkins, inside.length) }] : []),
            ]}
          />
        )}
      </div>

      {/* The overview pairs green with copper, so the separator runs from one to the other. */}
      <div style={{ "--page": "var(--money)" } as React.CSSProperties}>
        <Divider />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        {seeMembers && (
          <Card title="Registrations" icon={ChartColumn} color="var(--people)" note="Last 14 days" className="xl:col-span-3">
            {drawn(members, () =>
              registered.some((r) => r.joined) ? (
                <div className="h-60 xl:h-full xl:min-h-60">
                  <ResponsiveContainer>
                    <AreaChart data={registered} margin={{ left: -24, right: 8, top: 8 }}>
                      <defs>
                        <linearGradient id="desk-reg" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--people)" stopOpacity={0.65} />
                          <stop offset="100%" stopColor="var(--pink)" stopOpacity={0.04} />
                        </linearGradient>
                        <linearGradient id="desk-line" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="var(--info)" />
                          <stop offset="50%" stopColor="var(--people)" />
                          <stop offset="100%" stopColor="var(--pink)" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
                      <XAxis dataKey="label" {...axis} minTickGap={14} />
                      <YAxis allowDecimals={false} {...axis} />
                      <Tooltip {...tooltip} />
                      <Area type="monotone" dataKey="joined" name="Registered" stroke="url(#desk-line)" strokeWidth={3} fill="url(#desk-reg)" dot={{ r: 3.5, fill: "var(--people)", strokeWidth: 0 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <Nothing icon={UserPlus} text="No registrations in the last two weeks." />
              ),
            )}
          </Card>
        )}
        {seeMembers && (
          <Card title="Member status" icon={Users} color="var(--primary)" note="Right now" className="xl:col-span-2">
            {drawn(members, () => (
              <Donut data={statuses} icon={Users} total={joined.length.toLocaleString("en-US")} unit="members" format={(n) => String(n)} />
            ))}
          </Card>
        )}

        {seePayments && (
          <Card title="Waiting for approval" icon={Wallet} color="var(--money)" note="Oldest first" className="xl:col-span-3">
            <Listing state={waiting} rows={asking} icon={CircleCheck} empty="No payment is waiting for you." href="/payments" more={asking.length > SHOWN ? `All ${asking.length} requests` : "Open payments"}>
              {(r) => (
                <Row key={r.id} color="var(--money)" href="/payments" lead={<PersonAvatar name={r.subject_name} className="size-10" />} title={r.subject_name} detail={`${method(r.method)}${r.reference ? ` · ${r.reference}` : ""}`} value={money(r.amount_due)} note={r.submitted_at ? ago(r.submitted_at) : undefined} />
              )}
            </Listing>
          </Card>
        )}
        {seeWalkins && (
          <Card title="Walk-ins now" icon={Timer} color="var(--info)" note="Ending soonest" className="xl:col-span-2">
            <Listing state={walkins} rows={inside} icon={Timer} empty="No walk-in pass is valid now." href="/walk-ins" more={inside.length > SHOWN ? `All ${inside.length} passes` : "Open walk-ins"}>
              {(w) => {
                const soon = parseISO(w.valid_until).getTime() - now < 3600000;
                return <Row key={w.id} color={soon ? "var(--orange)" : "var(--info)"} href="/walk-ins" lead={<PersonAvatar name={w.full_name} className="size-10" />} title={w.full_name} detail={left(w.valid_until, now)} value={money(w.amount)} note={method(w.method)} />;
              }}
            </Listing>
          </Card>
        )}

        {seeDoor && (
          <Card title="Door traffic" icon={ChartColumn} color="var(--success)" note={<Key items={[["Let in", "var(--success)"], ["Refused", "var(--alert)"]]} />} className="xl:col-span-3">
            {scans.error ? (
              <ErrorBox message={scans.error} onRetry={scans.reload} />
            ) : !scans.data ? (
              <Loading compact />
            ) : traffic.length === 0 ? (
              <Nothing icon={DoorOpen} text="Nobody has scanned at the door today." />
            ) : (
              <div className="h-64 xl:h-[calc(100%-3.25rem)] xl:min-h-64">
                <ResponsiveContainer>
                  <BarChart data={traffic} margin={{ left: -26, right: 4, top: 6 }}>
                    <defs>
                      <linearGradient id="desk-in" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--success)" />
                        <stop offset="100%" stopColor="var(--info)" stopOpacity={0.55} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
                    <XAxis dataKey="label" {...axis} minTickGap={8} />
                    <YAxis allowDecimals={false} {...axis} />
                    <Tooltip {...tooltip} cursor={cursor} />
                    <Bar dataKey="allowed" name="Let in" stackId="door" fill="url(#desk-in)" maxBarSize={34} />
                    <Bar dataKey="denied" name="Refused" stackId="door" fill="var(--alert)" radius={[7, 7, 0, 0]} maxBarSize={34} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        )}
        {seeDoor && (
          <Card title="Door results" icon={ChartPie} color="var(--info)" note="Today's scans" className="xl:col-span-2">
            {drawn(scans, () => (
              <Donut data={results} icon={ChartPie} total={String(events.length)} unit="scans" format={(n) => String(n)} />
            ))}
          </Card>
        )}

        {seePayments && (
          <Card title="Dues to collect" icon={ClipboardList} color="var(--pink)" note="Most urgent first" className="xl:col-span-3">
            <Listing state={dues} rows={owing} icon={CircleCheck} empty="No dues are open." href="/payments" more={owing.length > SHOWN ? `All ${owing.length} dues` : "Open payments"}>
              {(r) => {
                const when = dueIn(r.due_date, today);
                const phone = r.member_phone;
                return (
                  <Row
                    key={r.id}
                    color={when.color}
                    href={r.member ? `/members/${r.member}` : "/payments"}
                    lead={<PersonAvatar name={r.subject_name} className="size-10" />}
                    title={r.subject_name}
                    detail={r.subject_type === "freelancer" ? "Freelance trainer" : (phone ?? "Member")}
                    extra={
                      phone ? (
                        <a href={`tel:${phone}`} aria-label={`Call ${r.subject_name}`} title="Call" className="gym-press relative z-10 grid size-9 shrink-0 place-items-center rounded-xl border bg-background/60 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                          <Phone className="size-4" />
                        </a>
                      ) : undefined
                    }
                    value={money(r.amount_due)}
                    note={when.text}
                  />
                );
              }}
            </Listing>
          </Card>
        )}
        {seePayments && (
          <Card title="Dues by urgency" icon={Hourglass} color="var(--orange)" note="Open requests" className="xl:col-span-2">
            {drawn(dues, () => (
              <Shares rows={urgency} icon={CircleCheck} empty="No dues are open." show={(n) => String(n)} />
            ))}
          </Card>
        )}

        {seeDoor && (
          <Card title="At the door" icon={ScanLine} color="var(--success)" note="Latest scans" className="xl:col-span-3">
            <Listing state={scans} rows={events} icon={ScanLine} empty="No scans yet today." href="/door" more="Open the door log">
              {(e) => {
                const ok = e.result === "allow";
                return <Row key={e.id} color={ok ? "var(--success)" : "var(--alert)"} href="/door" lead={<Dot icon={ok ? DoorOpen : DoorClosed} />} title={e.display_name || `Machine ${e.machine_id}`} detail={`ID ${e.machine_id}`} value={timeOnly(e.occurred_at)} note={ok ? "Let in" : reasonLabel(e.reason) || "Refused"} />;
              }}
            </Listing>
          </Card>
        )}

        {seeClasses && (
          <Card title="Today's schedule" icon={CalendarDays} color="var(--indigo)" note="Still to finish" className="xl:col-span-2">
            <Listing state={classes} rows={coming} icon={CalendarDays} empty="Nothing more on today." href="/classes" more="Open events and classes">
              {(s) => <Row key={s.id} color={s.seats_left > 0 ? "var(--indigo)" : "var(--orange)"} href="/classes" lead={<Dot icon={CalendarDays} />} title={s.name} detail={[s.trainer_name ?? "No trainer", s.room].filter(Boolean).join(" · ")} value={timeOnly(s.starts_at)} note={`${s.booked_count}/${s.capacity} booked`} />}
            </Listing>
          </Card>
        )}

        {seeMembers && (
          <Card title="Latest registrations" icon={UserPlus} color="var(--people)" note={`${joinedToday} today`} className="xl:col-span-3">
            <Listing state={members} rows={joined} icon={UserPlus} empty="No members yet." href="/members" more="All members">
              {(m, i) => <Row key={m.id} color={PALETTE[i % PALETTE.length]} href={`/members/${m.id}`} lead={<PersonAvatar name={m.full_name} className="size-10" />} title={m.full_name} detail={`${m.plan_name ?? "No plan"} · ID ${m.machine_id}`} value={format(parseISO(m.joined_on), "d MMM")} extra={<StatusBadge status={m.status} />} />}
            </Listing>
          </Card>
        )}
        {seeMembers && (
          <Card title="Popular plans" icon={Layers} color="var(--money)" note="Active members" className="xl:col-span-2">
            {drawn(members, () => (
              <Shares rows={plans} icon={Layers} empty="No active members yet." show={(n) => String(n)} />
            ))}
          </Card>
        )}
        {seeNews && (
          <Card title="Announcements" icon={Megaphone} color="var(--indigo)" note="Showing now" className="xl:col-span-5">
            <Listing state={news} rows={notices} icon={Megaphone} empty="No announcement is showing." href="/announcements" more="Open announcements">
              {(a, i) => <Row key={a.id} color={PALETTE[i % PALETTE.length]} href="/announcements" lead={<Dot icon={Megaphone} />} title={a.title} detail={a.body} value={format(parseISO(a.published_at), "d MMM")} />}
            </Listing>
          </Card>
        )}
      </div>
    </div>
  );
}
