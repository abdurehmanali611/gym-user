"use client";

import * as React from "react";
import { Check, Search, X, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { LoadingText, Spin } from "@/components/app/loaders";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/** One of the things a page can list: what its tile and its card say and wear. */
export type View = { key: string; label: string; hint: string; icon: LucideIcon; color: string };

/** The coloured card under the tiles: what is shown, how many, and the tools to narrow it.
 *  `centerTools` puts them in the middle of the header on a wide screen, and on their own centered row below that. */
export function Section({ view, title, subtitle, tools, centerTools, toolsTop, children }: { view: View; title?: string; subtitle: string; tools?: React.ReactNode; centerTools?: boolean; /** Tools of more than one row: the title stays level with the first row. */ toolsTop?: boolean; children: React.ReactNode }) {
  return (
    <section className="gym-chart gym-fade-in min-w-0 p-4 sm:p-5" style={tint(view.color)}>
      <header className={cn("mb-4 flex flex-wrap items-center gap-3", toolsTop && "sm:items-start", centerTools && "xl:grid xl:grid-cols-[1fr_auto_1fr]")}>
        <div className={cn("mr-auto flex items-center gap-3", toolsTop && "sm:h-10")}>
          <span className="gym-tile-icon grid size-9 place-items-center rounded-xl">
            <view.icon className="size-4.5" />
          </span>
          <div>
            <h2 className="text-xl font-semibold uppercase leading-none">{title ?? view.label}</h2>
            <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
              {subtitle.endsWith("…") ? <LoadingText>{subtitle}</LoadingText> : subtitle}
            </p>
          </div>
        </div>
        {tools}
      </header>
      <div>{children}</div>
    </section>
  );
}

export function SearchBox({ label, value, onChange, placeholder = "Search name or phone" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input aria-label={label} className="h-10 rounded-xl pl-10 pr-10" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

/** A figure that also chooses what is listed below. */
export function ViewTile({ view, count, on, onPick }: { view: View; count: number | undefined; on: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      style={tint(view.color)}
      className={cn(
        "gym-tile gym-lift gym-press flex min-w-0 cursor-pointer items-center gap-3 p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-4",
        on && "ring-2 ring-[var(--tile)]",
      )}
    >
      <span className="gym-tile-icon grid size-11 shrink-0 place-items-center rounded-2xl max-sm:hidden">
        <view.icon className="size-5" />
      </span>
      <span className="relative min-w-0">
        <span className="block truncate text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">{view.label}</span>
        <span className="block font-display text-3xl font-semibold leading-tight tabular-nums text-[var(--tile)]">{count === undefined ? "—" : count.toLocaleString("en-US")}</span>
        <span className="block truncate text-xs text-muted-foreground">{view.hint}</span>
      </span>
    </button>
  );
}

/** A pill that is one choice among a few. */
export function Chip({ on, onClick, children, className, label }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string; label?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "gym-press cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        on ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Cancel and submit, side by side at the foot of a dialog form. */
export function FormButtons({ onClose, busy, label, busyLabel = "Saving…" }: { onClose: () => void; busy: boolean; label: string; busyLabel?: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={onClose}>
        Cancel
      </Button>
      <Button type="submit" className="gym-press h-11 rounded-xl font-semibold" disabled={busy}>
        {busy ? <Spin /> : <Check />} {busy ? busyLabel : label}
      </Button>
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-alert/40 bg-alert/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  );
}

/** An initials avatar ringed in the surrounding `--tile` colour. */
export function PersonAvatar({ name, photo, className }: { name: string; photo?: string; className?: string }) {
  return (
    <Avatar className={cn("size-11 ring-2 ring-[color-mix(in_oklab,var(--tile)_55%,transparent)] ring-offset-2 ring-offset-card", className)}>
      {photo && <AvatarImage src={photo} alt="" className="object-cover" />}
      <AvatarFallback className="gym-dot font-semibold">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

export function DialogBody({ icon: Icon, color, title, description, className, children }: { icon: LucideIcon; color: string; title: string; description: string; className?: string; children: React.ReactNode }) {
  return (
    <DialogContent className={cn("max-h-[92dvh] overflow-y-auto rounded-3xl sm:max-w-lg", className)}>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2.5 pr-6 text-xl font-semibold uppercase">
          <span className="gym-tile-icon grid size-9 shrink-0 place-items-center rounded-xl" style={tint(color)}>
            <Icon className="size-4.5" />
          </span>
          {title}
        </DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {children}
    </DialogContent>
  );
}
