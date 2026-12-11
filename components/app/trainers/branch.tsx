"use client";

import * as React from "react";
import Link from "next/link";
import { Eye, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tint } from "@/components/app/chart-bits";
import { Empty, ErrorBox, Loading } from "@/components/app/ui-bits";
import { PersonAvatar, SearchBox, Section, type View } from "@/components/app/section-kit";
import type { FetchState } from "@/hooks/use-fetch";
import type { TrainerOption } from "@/lib/types";

/** The branch's own employee trainers and the members each one looks after. */
export function BranchTrainers({ view, trainers, canManageStaff }: { view: View; trainers: FetchState<TrainerOption[]>; canManageStaff: boolean }) {
  const [q, setQ] = React.useState("");
  const rows = trainers.data ?? [];
  const term = q.trim().toLowerCase();
  const shown = rows.filter((t) => !term || t.name.toLowerCase().includes(term) || t.phone.toLowerCase().includes(term));
  const coached = rows.reduce((sum, t) => sum + t.clients, 0);

  return (
    <Section
      view={view}
      subtitle={!trainers.data ? "Fetching trainers…" : `${shown.length} ${shown.length === 1 ? "trainer" : "trainers"} · ${coached} ${coached === 1 ? "member" : "members"} coached`}
      tools={<SearchBox label="Search branch trainers" value={q} onChange={setQ} />}
    >
      {trainers.error ? (
        <ErrorBox message={trainers.error} onRetry={trainers.reload} />
      ) : !trainers.data ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Empty
          title={rows.length ? "No trainer matches" : "No branch trainers yet"}
          hint={rows.length ? "Try a different name or phone." : canManageStaff ? "Add a staff account with the employee trainer role." : "The manager adds branch trainers as staff accounts."}
        />
      ) : (
        <ul className="gym-fade-in grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {shown.map((t) => (
            <li key={t.id} className="gym-person flex flex-col gap-3 p-4 pt-5" style={tint(view.color)}>
              <div className="flex items-center gap-3">
                <PersonAvatar name={t.name} className="size-14 text-lg" />
                <div className="min-w-0">
                  <p className="truncate text-base font-bold">{t.name}</p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Phone className="size-3 shrink-0" /> <span className="truncate">{t.phone || "No phone"}</span>
                  </p>
                </div>
              </div>
              <div className="gym-person-box flex items-center justify-between gap-3 px-3 py-2.5">
                <p className="flex items-baseline gap-2">
                  <span className="font-display text-3xl font-semibold leading-none tabular-nums text-[var(--tile)]">{t.clients}</span>
                  <span className="text-xs text-muted-foreground">active {t.clients === 1 ? "client" : "clients"}</span>
                </p>
                <Button asChild variant="outline" size="sm" className="gym-press h-9 rounded-xl">
                  <Link href={`/trainers/${t.id}`} aria-label={`View ${t.name}`}>
                    <Eye /> View
                  </Link>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
