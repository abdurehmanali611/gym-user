"use client";

import * as React from "react";
import { Check, Dumbbell, Pencil, UserPlus, UserRound, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { Spin } from "@/components/app/loaders";
import { FormError, PersonAvatar } from "@/components/app/section-kit";
import { cn } from "@/lib/utils";

export const FIELD = "h-11 rounded-xl bg-background/70 transition-shadow focus-visible:shadow-[0_0_0_4px_color-mix(in_oklab,var(--tile,var(--primary))_18%,transparent)]";

/** A numbered, tinted part of the form. The number turns into a tick once what it needs is filled in. */
export function FormPart({ step, done, optional, icon: Icon, title, hint, color, children }: { step: number; done: boolean; optional?: boolean; icon: LucideIcon; title: string; hint: string; color: string; children: React.ReactNode }) {
  return (
    <section style={tint(color)} className="relative overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_35%,transparent)] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--tile)_9%,var(--card)),var(--card)_55%)] shadow-[0_18px_36px_-30px_var(--tile)] transition-colors focus-within:border-[color-mix(in_oklab,var(--tile)_75%,transparent)]">
      <header className="relative flex items-center gap-3 overflow-hidden border-b border-[color-mix(in_oklab,var(--tile)_25%,transparent)] bg-[linear-gradient(90deg,color-mix(in_oklab,var(--tile)_26%,transparent),transparent_85%)] px-4 py-3.5">
        <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-[var(--tile)]" />
        <Icon aria-hidden className="pointer-events-none absolute -right-3 -top-4 size-20 text-[var(--tile)] opacity-10" />
        <span className="gym-dot grid size-10 shrink-0 place-items-center rounded-2xl">
          <Icon className="size-5" />
        </span>
        <div className="mr-auto min-w-0">
          <h3 className="text-sm font-bold uppercase tracking-[0.1em]">{title}</h3>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        <span
          aria-label={done ? `${title} complete` : optional ? `${title} is optional` : `Step ${step}`}
          className={cn(
            "relative grid h-7 min-w-7 shrink-0 place-items-center rounded-full border-2 px-1.5 text-xs font-bold tabular-nums transition-colors",
            done ? "border-[var(--tile)] bg-[var(--tile)] text-[#08110e]" : "border-[color-mix(in_oklab,var(--tile)_55%,transparent)] bg-background/70 text-[var(--tile)]",
          )}
        >
          {done ? <Check className="size-4" /> : optional ? <span className="px-1">Optional</span> : step}
        </span>
      </header>
      <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">{children}</div>
    </section>
  );
}

/** An input with an icon inside it, at the left. */
export function WithIcon({ icon: Icon, ...props }: React.ComponentProps<typeof Input> & { icon: LucideIcon }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--tile)]" />
      <Input {...props} className={cn(FIELD, "pl-10")} />
    </div>
  );
}

/** A dialog for making or editing a person: a banner that previews them, the form's parts, and a footer that stays put.
    `progress` counts what is still needed for a new record. */
export function FormShell({ color, name, photo, fallbackTitle, badge, description, editing, progress, onSubmit, onClose, error, busy, uploading, submitLabel, children }: { color: string; name: string; photo?: string; fallbackTitle: string; badge?: React.ReactNode; description: string; editing: boolean; progress?: { filled: number; total: number }; onSubmit: (e: React.FormEvent) => void; onClose: () => void; error: string | null; busy: boolean; uploading?: boolean; submitLabel: string; children: React.ReactNode }) {
  return (
    <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden rounded-3xl border border-primary/30 p-0 shadow-[0_40px_80px_-40px_var(--primary)] sm:max-w-3xl">
      <DialogHeader style={tint(color)} className="relative shrink-0 overflow-hidden border-b border-[color-mix(in_oklab,var(--tile)_35%,transparent)] bg-[linear-gradient(120deg,color-mix(in_oklab,var(--primary)_38%,var(--card)),color-mix(in_oklab,var(--tile)_20%,var(--card))_55%,var(--card))] px-5 py-4 text-left sm:px-6 sm:py-5">
        <Dumbbell aria-hidden className="pointer-events-none absolute -bottom-9 right-10 size-36 -rotate-12 text-foreground opacity-[0.07]" />
        <span aria-hidden className="pointer-events-none absolute -left-10 -top-16 size-40 rounded-full bg-primary/25 blur-2xl" />
        <div className="relative flex items-center gap-4 pr-8">
          <span className="relative shrink-0">
            {photo || name ? (
              <PersonAvatar name={name} photo={photo} className="size-16 text-xl" />
            ) : (
              <span className="grid size-16 place-items-center rounded-full border-2 border-dashed border-foreground/30 bg-background/40">
                <UserRound className="size-7 text-muted-foreground" />
              </span>
            )}
            <span className="gym-dot absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full ring-2 ring-card">{editing ? <Pencil className="size-3.5" /> : <UserPlus className="size-3.5" />}</span>
          </span>
          <div className="min-w-0">
            <DialogTitle className="truncate text-2xl font-semibold uppercase leading-tight tracking-wide">{name || fallbackTitle}</DialogTitle>
            {badge && <p className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded-full bg-[color-mix(in_oklab,var(--tile)_22%,var(--card))] px-2.5 py-0.5 text-xs font-bold text-[var(--tile)]">{badge}</p>}
            <DialogDescription className="mt-1.5 text-xs">{description}</DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        {/* A flex column: grid rows would squash the clipped cards instead of scrolling. */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 *:shrink-0 sm:p-6">{children}</div>

        <div className="grid shrink-0 gap-3 border-t border-primary/25 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--primary)_8%,var(--card)),var(--card))] px-4 py-3 sm:px-6 sm:py-4">
          <FormError message={error} />
          <div className="flex flex-wrap items-center gap-3">
            {progress && (
              <div className="mr-auto grid min-w-40 flex-1 gap-1.5">
                <p className="text-xs font-semibold text-muted-foreground" aria-live="polite">
                  {progress.filled === progress.total ? <span className="text-primary">Ready to create</span> : `${progress.filled} of ${progress.total} required details`}
                </p>
                <div aria-hidden className="h-2 max-w-64 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--primary),var(--success))] transition-[width] duration-300" style={{ width: `${(progress.filled / progress.total) * 100}%` }} />
                </div>
              </div>
            )}
            <div className="ml-auto flex w-full gap-2 sm:w-auto">
              <Button type="button" variant="outline" className="gym-press h-11 flex-1 rounded-xl px-5 sm:flex-none" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" className="gym-press h-11 flex-[2] rounded-xl px-6 font-semibold shadow-[0_14px_28px_-14px_var(--primary)] sm:flex-none" disabled={busy || uploading}>
                {busy || uploading ? <Spin className="size-4" /> : editing ? <Check /> : <UserPlus />}
                {uploading ? "Uploading…" : busy ? "Saving…" : submitLabel}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </DialogContent>
  );
}
