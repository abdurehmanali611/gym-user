"use client";

import * as React from "react";
import Link from "next/link";
import { format, parseISO, startOfDay } from "date-fns";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, CalendarClock, ChartColumn, ChartPie, Clock, DoorOpen, Layers, ReceiptText, UserPlus, Users, Wallet } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { axis, Card, cursor, Donut, Key, Nothing, PALETTE, Shares, Tile, tint, tooltip } from "@/components/app/chart-bits";
import { PeriodFilter } from "@/components/app/period-filter";
import { ErrorBox, Loading, StatusBadge } from "@/components/app/ui-bits";
import { useFetch } from "@/hooks/use-fetch";
import { apiAll, errMsg } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date, initials, isoDay, money, titleCase } from "@/lib/format";
import { buckets, periodRange, periodTitle, type Period } from "@/lib/period";
import type { Member, Summary } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Every member of the branch, for the registration charts. */
function useMembers(enabled: boolean) {
  const [state, setState] = React.useState<{ rows: Member[] | null; error: string | null }>({ rows: null, error: null });
  React.useEffect(() => {
    if (!enabled) return;
    let off = false;
    apiAll<Member>("/members/")
      .then((rows) => !off && setState({ rows, error: null }))
      .catch((e) => !off && setState({ rows: null, error: errMsg(e) }));
    return () => {
      off = true;
    };
  }, [enabled]);
  return state;
}

/** The branch at a glance for a chosen period: money, members, registrations and the door. */
export function OverviewReport() {
  const { can } = useAuth();
  const [pick, setPick] = React.useState<{ period: Period; anchor: Date }>(() => ({ period: "day", anchor: startOfDay(new Date()) }));
  const { period, anchor } = pick;
  const range = periodRange(period, anchor);
  const from = isoDay(range.from);
  const to = isoDay(range.to);
  const report = useFetch<Summary>("/reports/summary/", { from, to });
  const members = useMembers(can("members"));
  const d = report.data;

  const filter = <PeriodFilter period={period} anchor={anchor} onChange={(p, a) => setPick({ period: p, anchor: a })} />;

  if (report.error)
    return (
      <div className="space-y-4">
        {filter}
        <ErrorBox message={report.error} onRetry={report.reload} />
      </div>
    );
  if (!d) return <Loading />;

  const cols = buckets(period, range.from, range.to);
  const title = periodTitle(period, anchor);
  const single = period === "day";

  const attendance = cols.list.map((b) => ({ ...b, allowed: 0, denied: 0 }));
  const slot = new Map(attendance.map((a) => [a.key, a]));
  for (const x of d.attendance.by_day) {
    const a = slot.get(cols.keyOf(parseISO(x.date)));
    if (a) {
      a.allowed += x.allowed;
      a.denied += x.denied;
    }
  }
  const byHour = d.attendance.peak_hours.map((x) => ({ hour: x.hour, entries: x.count })).sort((a, b) => a.hour - b.hour);
  const first = byHour.findIndex((h) => h.entries);
  const last = byHour.length - 1 - [...byHour].reverse().findIndex((h) => h.entries);
  const hours = first < 0 ? [] : byHour.slice(Math.max(0, first - 1), last + 2).map((h) => ({ ...h, label: `${String(h.hour).padStart(2, "0")}:00` }));
  const busiest = Math.max(0, ...hours.map((h) => h.entries));

  const rows = members.rows ?? [];
  const registered = cols.list.map((b) => ({ ...b, joined: rows.filter((m) => m.joined_on && cols.keyOf(parseISO(m.joined_on)) === b.key).length }));
  const joined = rows.filter((m) => m.joined_on && m.joined_on >= from && m.joined_on <= to);
  const planCount = new Map<string, number>();
  for (const m of joined) planCount.set(m.plan_name ?? "No plan", (planCount.get(m.plan_name ?? "No plan") ?? 0) + 1);
  const plans = [...planCount]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, value], i) => ({ name, value, color: PALETTE[(i + 1) % PALETTE.length] }));
  const latest = [...joined].sort((a, b) => b.joined_on.localeCompare(a.joined_on) || b.created_at.localeCompare(a.created_at)).slice(0, 6);

  const sources = [
    { name: "Members", value: Number(d.revenue.members), color: "var(--primary)" },
    { name: "Freelance trainers", value: Number(d.revenue.freelancers), color: "var(--people)" },
    { name: "Walk-ins", value: Number(d.revenue.walk_ins), color: "var(--money)" },
  ];
  const CHANNEL: Record<string, string> = { cash: "var(--success)", telebirr: "var(--info)", cbe: "var(--pink)" };
  const methods = Object.entries(d.revenue.by_method).map(([k, v]) => ({ name: k === "cbe" ? "CBE" : titleCase(k), value: Number(v), color: CHANNEL[k] ?? "var(--orange)" }));
  const STATUS: Record<string, string> = { active: "var(--success)", frozen: "var(--info)", inactive: "var(--orange)" };
  const statuses = Object.entries(d.members.by_status).map(([k, v]) => ({ name: titleCase(k), value: v, color: STATUS[k] ?? "var(--pink)" }));
  const door = [
    { name: "Allowed", value: d.attendance.allowed, color: "var(--success)" },
    { name: "Denied", value: d.attendance.denied, color: "var(--alert)" },
  ];

  const hourChart = hours.length ? (
    <div className="h-56">
      <ResponsiveContainer>
        <BarChart data={hours} margin={{ left: -26, right: 4, top: 6 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="label" {...axis} minTickGap={8} />
          <YAxis allowDecimals={false} {...axis} />
          <Tooltip {...tooltip} cursor={cursor} />
          <Bar dataKey="entries" name="Entries" radius={[7, 7, 0, 0]} maxBarSize={30}>
            {/* the busiest hours are warm, the quiet ones cool */}
            {hours.map((h) => (
              <Cell key={h.hour} fill={h.entries >= busiest * 0.8 ? "var(--orange)" : h.entries >= busiest * 0.4 ? "var(--money)" : "var(--info)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  ) : (
    <Nothing icon={Clock} text="No door entries in this period." />
  );

  return (
    <div className="space-y-4">
      {filter}
      <div className={cn("space-y-4 transition-opacity", report.loading && "opacity-60")} aria-busy={report.loading}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Tile label="Revenue" value={money(d.revenue.total)} sub={`Collected · ${title}`} icon={Wallet} color="var(--money)" />
          <Tile label="New registrations" value={d.members.new} sub="Registered by reception" icon={UserPlus} color="var(--people)" />
          <Tile label="Entries" value={d.attendance.allowed} sub={`${d.attendance.denied} denied at the door`} icon={DoorOpen} color="var(--success)" />
          <Tile label="Members" value={d.members.total} sub={`${d.members.freelancers_active} freelance ${d.members.freelancers_active === 1 ? "trainer" : "trainers"} active`} icon={Users} color="var(--primary)" />
          <Tile label="Open dues" value={money(d.dues.open_amount)} sub={`${d.dues.open_requests} unpaid right now`} icon={ReceiptText} color="var(--pink)" />
          <Tile label="Expiring soon" value={d.expiring_soon} sub="Within the next 7 days" icon={CalendarClock} color="var(--info)" />
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Card
            title="Attendance"
            icon={DoorOpen}
            color="var(--success)"
            note={single ? "Entries by hour" : <Key items={[["Allowed", "var(--primary)"], ["Denied", "var(--alert)"]]} />}
            className="xl:col-span-2"
          >
            {single ? (
              hourChart
            ) : attendance.some((a) => a.allowed || a.denied) ? (
              <div className="h-56 xl:h-full xl:max-h-72 xl:min-h-56">
                <ResponsiveContainer>
                  <BarChart data={attendance} margin={{ left: -22, right: 6, top: 6 }}>
                    <defs>
                      <linearGradient id="ov-in" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" />
                        <stop offset="100%" stopColor="var(--info)" stopOpacity={0.55} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
                    <XAxis dataKey="label" {...axis} minTickGap={14} />
                    <YAxis allowDecimals={false} {...axis} />
                    <Tooltip {...tooltip} cursor={cursor} />
                    <Bar dataKey="allowed" name="Allowed" stackId="door" fill="url(#ov-in)" maxBarSize={46} />
                    <Bar dataKey="denied" name="Denied" stackId="door" fill="var(--alert)" radius={[7, 7, 0, 0]} maxBarSize={46} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Nothing icon={DoorOpen} text="No door entries in this period." />
            )}
          </Card>
          <Card title="Revenue sources" icon={ChartPie} color="var(--money)">
            <Donut data={sources} icon={ChartPie} total={Math.round(Number(d.revenue.total)).toLocaleString("en-US")} unit="ETB total" format={(n) => money(n)} />
          </Card>

          {can("members") && (
            <Card title="Registrations" icon={ChartColumn} color="var(--people)" note={single ? "The week up to this day" : `Per ${cols.unit}`} className="xl:col-span-2">
              {members.error ? (
                <ErrorBox message={members.error} />
              ) : !members.rows ? (
                <Loading compact />
              ) : registered.some((r) => r.joined) ? (
                <div className="h-56 xl:h-full xl:max-h-72 xl:min-h-56">
                  <ResponsiveContainer>
                    <AreaChart data={registered} margin={{ left: -22, right: 8, top: 8 }}>
                      <defs>
                        <linearGradient id="ov-reg" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--people)" stopOpacity={0.65} />
                          <stop offset="100%" stopColor="var(--pink)" stopOpacity={0.04} />
                        </linearGradient>
                        <linearGradient id="ov-line" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="var(--info)" />
                          <stop offset="50%" stopColor="var(--people)" />
                          <stop offset="100%" stopColor="var(--pink)" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
                      <XAxis dataKey="label" {...axis} minTickGap={14} />
                      <YAxis allowDecimals={false} {...axis} />
                      <Tooltip {...tooltip} />
                      <Area type="monotone" dataKey="joined" name="Registered" stroke="url(#ov-line)" strokeWidth={3} fill="url(#ov-reg)" dot={registered.length <= 14 ? { r: 4, fill: "var(--people)", strokeWidth: 0 } : false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <Nothing icon={UserPlus} text="No registrations in this period." />
              )}
            </Card>
          )}
          <Card title="Member status" icon={Users} color="var(--primary)" note="Right now">
            <Donut data={statuses} icon={Users} total={`${d.members.total}`} unit="members" format={(n) => String(n)} />
          </Card>

          {single ? (
            <Card title="Door results" icon={Clock} color="var(--info)">
              <Donut data={door} icon={Clock} total={`${d.attendance.allowed + d.attendance.denied}`} unit="scans" format={(n) => String(n)} />
            </Card>
          ) : (
            <Card title="Busiest hours" icon={Clock} color="var(--orange)" note="Entries by hour">
              {hourChart}
            </Card>
          )}
          <Card title="Paid by" icon={Wallet} color="var(--info)" note="Revenue by channel">
            <Shares rows={methods} icon={Wallet} empty="No money collected in this period." show={(n) => money(n)} />
          </Card>
          {can("members") && (
            <Card title="Chosen plans" icon={Layers} color="var(--pink)" note="New members">
              {members.rows ? <Shares rows={plans} icon={Layers} empty="No registrations in this period." show={(n) => String(n)} /> : <Loading compact />}
            </Card>
          )}
        </div>

        {can("members") && (
          <Card title="Latest registrations" icon={UserPlus} color="var(--people)" note={`${joined.length} in ${single ? date(from) : title}`}>
            {!members.rows ? (
              <Loading compact />
            ) : latest.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">No one was registered in this period.</p>
            ) : (
              <ul className="grid gap-2.5 md:grid-cols-2">
                {latest.map((m, i) => (
                  <li key={m.id} style={tint(PALETTE[i % PALETTE.length])}>
                    <Link href={`/members/${m.id}`} className="gym-row flex items-center gap-3 rounded-2xl p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <Avatar className="size-10">
                        <AvatarFallback className="gym-dot text-xs font-bold">{initials(m.full_name)}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{m.full_name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {m.plan_name ?? "No plan"} · {format(parseISO(m.joined_on), "d MMM")}
                        </span>
                      </span>
                      <StatusBadge status={m.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/members" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-people hover:underline">
              All members <ArrowRight className="size-4" />
            </Link>
          </Card>
        )}
      </div>
    </div>
  );
}
