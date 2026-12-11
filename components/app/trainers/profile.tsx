"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Dumbbell, Phone, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tint } from "@/components/app/chart-bits";
import { PersonAvatar } from "@/components/app/section-kit";
import { cn } from "@/lib/utils";

export type Fact = { label: string; value: React.ReactNode; icon: LucideIcon };

/** A rounded label under the trainer's name. */
export const CHIP = "flex items-center gap-1.5 rounded-full border bg-background/50 px-3 py-1";

// The figure cards take turns between green and the colour of the Trainers menu button.
const FACT_COLORS = ["var(--primary)", "var(--page, var(--orange))"];

/** The top of a person's page: who they are, what can be done, and their main figures.
    `actions` sit beside the name; a longer set of buttons goes in `toolbar`, on its own line. */
export function TrainerProfile({ name, photo, phone, kind, kindIcon: KindIcon, color, badge, facts, actions, toolbar, back = { href: "/trainers", label: "All trainers" } }: { toolbar?: React.ReactNode; back?: { href: string; label: string }; name: string; photo?: string; phone: string; kind: string; kindIcon: LucideIcon; color: string; badge?: React.ReactNode; facts: Fact[]; actions?: React.ReactNode }) {
  return (
    <div style={tint(color)} className="space-y-4">
      <Button asChild variant="outline" className="gym-press h-10 rounded-xl">
        <Link href={back.href}>
          <ArrowLeft /> {back.label}
        </Link>
      </Button>

      {/* Green from the left, the Trainers menu colour from the right, like the cards below. */}
      <section className="relative overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--page,var(--orange))_45%,transparent)] bg-[linear-gradient(110deg,color-mix(in_oklab,var(--primary)_36%,var(--card)),var(--card)_48%,color-mix(in_oklab,var(--page,var(--orange))_32%,var(--card)))] p-5 shadow-[-18px_28px_56px_-38px_var(--primary),18px_28px_56px_-38px_var(--page,var(--orange))] sm:p-7">
        <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-[linear-gradient(90deg,var(--primary)_20%,var(--page,var(--orange))_80%)]" />
        <Dumbbell aria-hidden className="pointer-events-none absolute -bottom-14 right-8 size-60 -rotate-12 text-[var(--page,var(--orange))] opacity-[0.12]" />
        <span aria-hidden className="pointer-events-none absolute -left-16 -top-24 size-64 rounded-full bg-primary/25 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-24 -right-12 size-64 rounded-full bg-[color-mix(in_oklab,var(--page,var(--orange))_28%,transparent)] blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <span className="relative shrink-0">
            <span className="block rounded-full bg-[linear-gradient(135deg,var(--primary),var(--page,var(--orange)))] p-1 shadow-[0_18px_34px_-16px_var(--page,var(--orange))]">
              <span className="block rounded-full bg-card ring-4 ring-card">
                <PersonAvatar name={name} photo={photo} className="size-28 font-display text-4xl text-foreground ring-0 ring-offset-0 **:data-[slot=avatar-fallback]:text-4xl **:data-[slot=avatar-fallback]:text-foreground" />
              </span>
            </span>
            <span style={tint("var(--page, var(--orange))")} className="gym-dot absolute -bottom-1 -right-1 grid size-10 place-items-center rounded-full ring-4 ring-card">
              <KindIcon className="size-5" />
            </span>
          </span>
          <div className="mr-auto min-w-0">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--page,var(--orange))_50%,transparent)] bg-[color-mix(in_oklab,var(--page,var(--orange))_22%,var(--card))] px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-[var(--page,var(--orange))]">
              <KindIcon className="size-3.5" /> {kind}
            </p>
            <h1 className="mt-2 break-words text-3xl font-semibold uppercase leading-tight tracking-wide sm:text-4xl">{name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className={cn(CHIP, "tabular-nums")}>
                <Phone className="size-4 text-primary" /> {phone || "No phone"}
              </span>
              {badge}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {phone && (
              <Button asChild className="gym-press h-11 rounded-xl px-5 font-semibold shadow-[0_14px_28px_-14px_var(--primary)]">
                <a href={`tel:${phone}`}>
                  <Phone /> Call
                </a>
              </Button>
            )}
            {actions}
          </div>
        </div>
        {toolbar && <div className="relative mt-5 flex flex-wrap items-center gap-2 border-t border-dashed border-foreground/15 pt-4">{toolbar}</div>}
      </section>

      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {facts.map((f, i) => (
          <div
            key={f.label}
            style={tint(FACT_COLORS[i % FACT_COLORS.length])}
            className="gym-lift relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_45%,transparent)] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_28%,var(--card)),var(--card)_72%)] p-4 shadow-[0_22px_44px_-30px_var(--tile)] sm:p-5"
          >
            <f.icon aria-hidden className="pointer-events-none absolute -right-5 -top-5 size-24 text-[var(--tile)] opacity-10" />
            <dt className="relative flex min-w-0 items-center gap-3">
              <span className="gym-dot grid size-11 shrink-0 place-items-center rounded-2xl">
                <f.icon className="size-5" />
              </span>
              <span className="min-w-0 text-[11px] font-bold uppercase leading-snug tracking-[0.12em] text-muted-foreground">{f.label}</span>
            </dt>
            <dd className={cn("relative line-clamp-2 break-words font-display font-semibold leading-tight tabular-nums", typeof f.value === "string" && f.value.length > 14 ? "text-xl" : "text-3xl")} title={typeof f.value === "string" ? f.value : undefined}>
              {f.value}
            </dd>
            <span aria-hidden className="absolute inset-x-5 bottom-0 h-1 rounded-t-full bg-[linear-gradient(90deg,var(--tile),transparent)]" />
          </div>
        ))}
      </dl>
    </div>
  );
}
