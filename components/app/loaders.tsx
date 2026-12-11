"use client";

import * as React from "react";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { tint } from "@/components/app/chart-bits";
import { cn } from "@/lib/utils";

/** The small spinner for buttons and single lines. It takes the text's colour. */
export function Spin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-4 shrink-0 animate-spin motion-reduce:animate-none", className)}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.22" />
      <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M21 12a9 9 0 0 1-2.6 6.4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

/** Words that a light passes over while something is on its way. */
export function LoadingText({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("gym-shimmer-text font-semibold", className)}>{children}</span>;
}

export function Dots({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("flex items-center justify-center gap-1.5", className)}>
      {["bg-primary", "bg-people", "bg-money"].map((tone, i) => (
        <span key={tone} className={cn("gym-bounce size-1.5 rounded-full", tone)} style={{ animationDelay: `${i * 140}ms` }} />
      ))}
    </span>
  );
}

/** Two rings turning against each other round whatever sits in the middle. */
export function Orbit({ color = "var(--primary)", className, children }: { color?: string; className?: string; children?: React.ReactNode }) {
  return (
    <span aria-hidden style={tint(color)} className={cn("relative grid size-20 shrink-0 place-items-center", className)}>
      <span className="gym-orbit-glow absolute inset-1 rounded-full" />
      <span className="gym-orbit absolute inset-0 rounded-full" />
      <span className="gym-orbit-inner absolute inset-[14%] rounded-full" />
      <span className="relative grid place-items-center text-[var(--tile)]">{children}</span>
    </span>
  );
}

/** What fills a card while its list is on its way: the rings, a line of text and the shapes of the rows to come. */
export function LoadingPanel({ label, color, icon: Icon, compact }: { label: string; color: string; icon: LucideIcon; compact?: boolean }) {
  if (compact) {
    return (
      <div role="status" style={tint(color)} className="gym-fade-in flex items-center justify-center gap-3 py-6">
        <Orbit color={color} className="size-11">
          <Icon className="size-4" />
        </Orbit>
        <LoadingText className="text-sm">{label}</LoadingText>
      </div>
    );
  }
  return (
    <div role="status" style={tint(color)} className="gym-fade-in space-y-5 py-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <Orbit color={color}>
          <Icon className="size-6" />
        </Orbit>
        <p className="font-display text-lg font-semibold uppercase leading-none">
          <LoadingText>{label}</LoadingText>
        </p>
        <Dots />
      </div>
      <div aria-hidden className="grid gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="gym-row flex items-center gap-3 rounded-2xl p-3" style={{ opacity: 1 - i * 0.28 }}>
            <span className="gym-skeleton size-10 shrink-0 rounded-2xl" />
            <span className="grid flex-1 gap-2">
              <span className="gym-skeleton h-3 rounded-full" style={{ width: `${46 - i * 6}%` }} />
              <span className="gym-skeleton h-2.5 rounded-full" style={{ width: `${68 - i * 9}%` }} />
            </span>
            <span className="gym-skeleton h-6 w-16 shrink-0 rounded-full max-sm:hidden" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The whole window, before there is anything else to show. */
export function ScreenLoading({ label }: { label: string }) {
  return (
    <div role="status" className="gym-screen fixed inset-0 z-50 grid place-items-center p-6">
      <div className="gym-fade-in flex w-full max-w-xs flex-col items-center gap-5 text-center">
        <Orbit className="size-32">
          <span className="grid size-18 place-items-center rounded-3xl bg-white shadow-xl shadow-primary/30">
            <Image src="/assets/aurafit-mark.png" alt="" width={128} height={128} priority className="size-14" />
          </span>
        </Orbit>
        <div className="space-y-1.5">
          <p className="gym-brand-text font-display text-3xl font-bold uppercase leading-none tracking-[0.08em]">AuraFit</p>
          <p className="text-sm">
            <LoadingText>{label}</LoadingText>
          </p>
        </div>
        <span aria-hidden className="gym-bar h-1.5 w-52 overflow-hidden rounded-full bg-muted" />
      </div>
    </div>
  );
}
