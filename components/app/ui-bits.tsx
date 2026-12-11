"use client";

import * as React from "react";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Copy, Inbox, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { LoadingPanel } from "@/components/app/loaders";
import { cn } from "@/lib/utils";
import { titleCase } from "@/lib/format";
import { pageLook } from "@/lib/page-look";
import { usePathname } from "next/navigation";

/** The banner at the top of every page, coloured and iconed after the area it belongs to. */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  eyebrow?: string;
}) {
  const look = pageLook(usePathname());
  const Icon = look.icon;
  return (
    <header className="gym-banner gym-fade-in mb-6 flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5" style={{ "--banner": `var(--page, ${look.color})` } as React.CSSProperties}>
      <div className="flex min-w-0 items-center gap-4">
        <span className="gym-banner-tile hidden size-14 shrink-0 place-items-center rounded-2xl sm:grid">
          <Icon className="size-7" />
        </span>
        <div className="min-w-0">
          <p className="gym-banner-eyebrow text-[11px] font-semibold uppercase tracking-[0.16em]">{eyebrow ?? look.area}</p>
          <h1 className="text-balance text-3xl font-semibold uppercase leading-tight tracking-wide sm:text-4xl">{title}</h1>
          {description && <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="relative flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export type Accent = "teal" | "amber" | "violet" | "sky" | "rose" | "green" | "slate";

const TILE: Record<Accent, string> = {
  teal: "bg-primary/15 text-primary ring-primary/30",
  amber: "bg-money/15 text-money ring-money/30",
  violet: "bg-people/15 text-people ring-people/30",
  sky: "bg-info/15 text-info ring-info/30",
  rose: "bg-alert/15 text-alert ring-alert/30",
  green: "bg-success/15 text-success ring-success/30",
  slate: "bg-muted text-muted-foreground ring-border",
};
const VALUE: Record<Accent, string> = {
  teal: "text-primary",
  amber: "text-money",
  violet: "text-people",
  sky: "text-info",
  rose: "text-alert",
  green: "text-success",
  slate: "text-foreground",
};

export function IconTile({ icon: Icon, accent = "teal", size = "md" }: { icon: LucideIcon; accent?: Accent; size?: "sm" | "md" }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center ring-1", size === "sm" ? "size-8 rounded-lg" : "size-11 rounded-xl", TILE[accent])}>
      <Icon className={size === "sm" ? "size-4" : "size-5"} />
    </span>
  );
}

export function Panel({
  title,
  icon,
  accent = "teal",
  actions,
  children,
  className,
}: {
  title?: string;
  icon?: LucideIcon;
  accent?: Accent;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("gym-surface p-4 sm:p-5", className)}>
      {(title || actions) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title ? (
            <h2 className="flex items-center gap-2.5 text-xl font-semibold uppercase">
              {icon && <IconTile icon={icon} accent={accent} size="sm" />}
              {title}
            </h2>
          ) : (
            <span />
          )}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [done, setDone] = React.useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={`${label} ${value}`}
      className="gym-press"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked: nothing to do */
        }
      }}
    >
      {done ? <Check className="text-success" /> : <Copy />}
    </Button>
  );
}

const TONES: Record<string, string> = {
  success: "bg-success/15 text-success ring-success/25",
  warning: "bg-money/15 text-money ring-money/25",
  danger: "bg-alert/15 text-alert ring-alert/25",
  info: "bg-info/15 text-info ring-info/25",
  people: "bg-people/15 text-people ring-people/25",
  primary: "bg-primary/15 text-primary ring-primary/25",
  muted: "bg-muted text-muted-foreground ring-border",
};

const STATUS_TONE: Record<string, string> = {
  active: "success",
  approved: "success",
  paid: "success",
  allow: "success",
  allowed: "success",
  linked: "success",
  covered: "success",
  due: "warning",
  submitted: "info",
  pending: "warning",
  upcoming: "info",
  ask: "warning",
  grace: "warning",
  frozen: "info",
  waitlist: "warning",
  booked: "info",
  attended: "success",
  scheduled: "info",
  cancelled: "muted",
  open: "success",
  closed: "muted",
  new: "warning",
  reviewed: "info",
  planned: "people",
  done: "success",
  dismissed: "muted",
  rejected: "danger",
  overdue: "danger",
  deny: "danger",
  denied: "danger",
  blocked: "danger",
  locked: "danger",
  suspended: "danger",
  inactive: "muted",
  expired: "muted",
  removed: "muted",
};

export function Tone({ tone, children, className }: { tone: keyof typeof TONES; children: React.ReactNode; className?: string }) {
  return (
    <Badge variant="secondary" className={cn("border-0 font-medium ring-1", TONES[tone], className)}>
      {children}
    </Badge>
  );
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Tone tone={(STATUS_TONE[status] ?? "muted") as string}>{label ?? titleCase(status)}</Tone>;
}

/** What a page shows while it fetches, in that page's colour and words. `compact` is for a small card. */
export function Loading({ label, compact }: { label?: string; compact?: boolean }) {
  const look = pageLook(usePathname());
  return <LoadingPanel label={label ?? look.loading} color={look.color} icon={look.icon} compact={compact} />;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-alert/40 bg-alert/10 px-4 py-8 text-center">
      <AlertTriangle className="size-5 text-destructive" />
      <p className="text-sm">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="gym-fade-in flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card/40 py-14 text-center">
      <IconTile icon={Inbox} accent="slate" />
      <p className="font-medium">{title}</p>
      {hint && <p className="max-w-sm text-sm text-muted-foreground">{hint}</p>}
      {action}
    </div>
  );
}

export function Pager({ page, pages, setPage, count }: { page: number; pages: number; setPage: (n: number) => void; count: number }) {
  if (pages <= 1) return <p className="mt-3 text-xs text-muted-foreground">{count} total</p>;
  return (
    <div className="mt-3 flex items-center justify-between text-sm">
      <span className="text-muted-foreground">
        {count} total · page {page} of {pages}
      </span>
      <div className="flex gap-1">
        <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page">
          <ChevronLeft />
        </Button>
        <Button variant="outline" size="icon" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page">
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

/** A labelled field. It keeps to the top of its grid cell, so a neighbour's hint does not stretch it. */
export function FormRow({
  label,
  error,
  hint,
  children,
  htmlFor,
  className,
  required,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  htmlFor?: string;
  className?: string;
  /** Marks the field with a red star. */
  required?: boolean;
}) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && (
          <span aria-hidden className="text-destructive">
            *
          </span>
        )}
      </Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
  icon,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  tone?: "danger" | "success" | "warning";
  icon?: LucideIcon;
  accent?: Accent;
}) {
  const acc: Accent = accent ?? (tone === "danger" ? "rose" : tone === "success" ? "green" : tone === "warning" ? "amber" : "teal");
  return (
    <div className="gym-surface gym-lift gym-fade-in flex items-start gap-3 p-4">
      {icon && <IconTile icon={icon} accent={acc} />}
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className={cn("mt-0.5 whitespace-nowrap font-display text-2xl font-semibold tabular-nums xl:text-3xl", tone || accent ? VALUE[acc] : "text-foreground")}>{value}</p>
        {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

/** Native select styled like our inputs: simple and robust inside dialogs. */
export function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      {...props}
      className={cn(
        "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground",
        className,
      )}
    />
  );
}

export function NoAccess() {
  return <ErrorBox message="Your role does not have access to this page." />;
}

/** Ring showing days left in a cycle: teal when comfortable, amber near the end, rose when out. */
export function DaysRing({ left, total }: { left: number | null; total?: number | null }) {
  const size = 84;
  const r = 34;
  const c = 2 * Math.PI * r;
  const frac = left === null || !total ? 0 : Math.max(0, Math.min(1, left / total));
  const color = left === null ? "var(--muted-foreground)" : left <= 0 ? "var(--alert)" : frac < 0.25 ? "var(--money)" : "var(--primary)";
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={left === null ? "No days left value" : `${left} days left`}>
      <svg width={size} height={size} viewBox="0 0 84 84" className="-rotate-90">
        <circle cx="42" cy="42" r={r} fill="none" stroke="var(--muted)" strokeWidth="7" />
        <circle cx="42" cy="42" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} />
      </svg>
      <div className="absolute text-center leading-none">
        <p className="font-display text-2xl font-semibold tabular-nums">{left ?? "—"}</p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">days</p>
      </div>
    </div>
  );
}

/** Parts a page's headline figures from what is below: green fading into the page's colour. */
export function Divider() {
  return (
    <div role="separator" className="my-6 flex items-center gap-3">
      <span className="h-px flex-1 bg-linear-to-r from-transparent to-primary/70" />
      <span aria-hidden className="size-2 rotate-45 rounded-[2px] bg-primary" />
      <span aria-hidden className="size-2 rotate-45 rounded-[2px] bg-[var(--page,var(--primary))]" />
      <span className="h-px flex-1 bg-linear-to-l from-transparent to-[var(--page,var(--primary))]" />
    </div>
  );
}
