"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { pageLook } from "@/lib/page-look";
import { navFor } from "@/components/app/app-shell";
import { ErrorBox, PageHeader } from "@/components/app/ui-bits";
import { DeskOverview } from "@/components/app/desk-overview";
import { OverviewReport } from "@/components/app/overview-report";
import { MainKpis } from "@/components/app/main-kpis";
import { titleCase } from "@/lib/format";

const ABOUT: Record<string, string> = {
  "/members": "Profiles, status and plans",
  "/payments": "Requests and approvals",
  "/cash-out": "Record expenses",
  "/walk-ins": "Daily payers at the desk",
  "/trainers": "Branch and freelance trainers",
  "/classes": "Events, classes and bookings",
  "/remarks": "Trainers' work and feedback",
  "/announcements": "News for members and staff",
  "/plans": "Membership plans and prices",
  "/door": "Devices and entry log",
  "/reports": "Revenue and attendance",
  "/audit": "Who changed what",
  "/settings": "Staff, roles, bank accounts",
  "/help": "Chat with the Apex team",
};

export default function OverviewPage() {
  const { user, can } = useAuth();
  const groups = navFor(can)
    .flatMap((g) => g.items)
    .filter((i) => i.href !== "/dashboard");
  const isDesk = can("payments", "approve") || can("walkins", "create");
  const first = (user?.name || user?.username || "").split(" ")[0];
  // Managers get the branch report here; the front desk gets its day.
  const report = can("reports");

  return (
    <div className="gym-overview">
      {report ? (
        <MainKpis />
      ) : isDesk ? null : (
        <PageHeader
          eyebrow={`${titleCase(user?.custom_role ?? user?.role ?? "")} · ${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`}
          title={`Welcome, ${first}`}
          description={[user?.tenant?.gym_name, user?.tenant?.name].filter(Boolean).join(" · ")}
        />
      )}
      {report ? (
        <OverviewReport />
      ) : isDesk ? (
        <DeskOverview />
      ) : groups.length === 0 ? (
        <ErrorBox message="Your account has no permissions yet. Ask your manager to assign a role." />
      ) : (
        <>
          <h2 className="mb-3 mt-6 text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">Jump to</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((i) => {
              const look = pageLook(i.href);
              return (
                <Link key={i.href} href={i.href} className="gym-banner gym-lift gym-press group flex items-center gap-3.5 p-4" style={{ "--banner": look.color } as React.CSSProperties}>
                  <span className="gym-banner-tile grid size-11 shrink-0 place-items-center rounded-xl">
                    <i.icon className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{i.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{ABOUT[i.href] ?? look.area}</span>
                  </span>
                  <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 motion-reduce:transform-none" />
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
