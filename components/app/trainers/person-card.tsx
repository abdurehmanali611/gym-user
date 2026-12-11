import * as React from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { tint } from "@/components/app/chart-bits";
import { PersonAvatar } from "@/components/app/section-kit";

export const CHIP = "flex min-w-0 items-center gap-1.5 rounded-full border bg-background/50 px-2.5 py-1 text-xs";
export const PANEL = "rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_14%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-3.5 py-3";

/** A person on the trainer lists: a coloured header with who they are, then whatever the list adds. */
export function PersonCard({
  color,
  other,
  mark: Mark,
  name,
  href,
  line,
  status,
  statusIcon: StatusIcon,
  corner,
  children,
}: {
  color: string;
  other: string;
  /** The large faint icon behind the header. */
  mark: LucideIcon;
  name: string;
  href?: string;
  /** The small line under the name. */
  line: React.ReactNode;
  status: string;
  statusIcon: LucideIcon;
  /** Top-right of the header, such as a delete button. */
  corner?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li
      style={{ ...tint(color), "--other": other } as React.CSSProperties}
      className="gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]"
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
      <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_28%,var(--card)))] p-4">
        <Mark aria-hidden className="pointer-events-none absolute -bottom-7 right-10 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
        <PersonAvatar name={name} className="relative size-16 text-lg" />
        <div className="relative min-w-0 flex-1">
          <p className="line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide">
            {href ? (
              <Link href={href} className="rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                {name}
              </Link>
            ) : (
              name
            )}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">{line}</p>
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--tile)_50%,transparent)] bg-background/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--tile)]">
            <StatusIcon className="size-3" /> {status}
          </span>
        </div>
        {corner && <div className="relative -mr-1 shrink-0 self-start">{corner}</div>}
      </div>
      <div className="flex flex-1 flex-col gap-3.5 p-4">{children}</div>
    </li>
  );
}
