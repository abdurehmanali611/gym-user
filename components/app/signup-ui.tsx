"use client";

import { Check, type LucideIcon } from "lucide-react";
import { authDisplay } from "@/components/app/auth-shell";
import { cn } from "@/lib/utils";

// The quieter pieces of the sign-up pages: one surface, plain fields, colour used for meaning.
export const SIGNUP_FIELD = "aura-field h-[3.25rem] w-full rounded-xl px-4 text-[15px] placeholder:text-slate-400 md:text-[15px] [@media(max-height:640px)]:h-12";
export const SIGNUP_LABEL = "aura-label flex items-center text-sm font-bold";
export const SIGNUP_HINT = "text-xs leading-snug text-slate-300";
export const SIGNUP_BODY = "flex flex-col gap-[clamp(1rem,3.2vh,1.75rem)] px-10 py-[clamp(1rem,3vh,2rem)] max-sm:px-5";
export const SIGNUP_PRIMARY =
  "aura-button inline-flex h-[3.25rem] cursor-pointer items-center justify-center gap-2 rounded-xl px-6 text-[15px] font-bold text-[oklch(0.17_0.04_165)] outline-none transition hover:brightness-110 focus-visible:ring-[3px] focus-visible:ring-[oklch(0.9_0.15_150/0.6)] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60 [@media(max-height:640px)]:h-12";
export const SIGNUP_SECONDARY =
  "inline-flex h-[3.25rem] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 px-5 text-sm font-semibold text-slate-100 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/45 [@media(max-height:640px)]:h-12";

export type Tone = "teal" | "gold" | "violet" | "green" | "rose";
export const TONE: Record<Tone, string> = {
  teal: "bg-sky-400/15 text-sky-300 ring-sky-300/35",
  gold: "bg-cyan-400/15 text-cyan-300 ring-cyan-300/35",
  violet: "bg-blue-400/15 text-blue-300 ring-blue-300/35",
  green: "bg-sky-200/15 text-sky-200 ring-sky-200/35",
  rose: "bg-red-500/15 text-red-300 ring-red-400/35",
};

/** Card header: a coloured icon, a title and one short line, with a thin progress bar under it. */
export function CardHeading({
  icon: Icon,
  tone,
  title,
  subtitle,
  aside,
  progress,
}: {
  icon: LucideIcon;
  tone: Tone;
  title: string;
  subtitle: string;
  aside?: string;
  /** 0 to 1 */
  progress?: number;
}) {
  return (
    <header className="px-10 pt-[clamp(1.25rem,4vh,2.25rem)] max-sm:px-5">
      <div className="flex items-center gap-3.5">
        <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl ring-1 [@media(max-height:640px)]:size-12", TONE[tone])}>
          <Icon className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-balance text-[1.35rem] font-extrabold leading-tight tracking-tight aura-heading sm:text-[1.7rem]" style={authDisplay()}>
            {title}
          </h2>
          <p className="text-sm leading-snug text-slate-300">{subtitle}</p>
        </div>
        {aside ? <span className="hidden max-w-36 shrink-0 truncate rounded-full sm:block bg-white/[0.07] px-2.5 py-1 text-[11px] font-bold text-slate-100">{aside}</span> : null}
      </div>
      {progress === undefined ? (
        <div className="mt-4 h-px bg-white/10" />
      ) : (
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <div className="aura-button h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${progress * 100}%` }} />
        </div>
      )}
    </header>
  );
}

/** The steps (or the review timeline) shown on the brand panel. */
export function StepRail({
  title,
  highlight,
  steps,
  current,
  onSelect,
}: {
  title: string;
  highlight: string;
  steps: { title: string; text: string }[];
  /** Index of the active step; `steps.length` means everything is done. */
  current: number;
  onSelect?: (i: number) => void;
}) {
  return (
    <div className="aura-rise relative flex max-w-sm flex-col gap-[clamp(1.25rem,4vh,2rem)] [animation-delay:120ms]">
      <h1 className="text-balance text-[2rem] font-extrabold leading-[1.12] tracking-tight aura-heading" style={authDisplay()}>
        {title} <span className="aura-highlight">{highlight}</span>
      </h1>
      <ol>
        {steps.map((s, i) => {
          const done = i < current;
          const on = i === current;
          return (
            <li key={s.title} aria-current={on ? "step" : undefined} className="relative flex gap-3.5 pb-[clamp(0.75rem,2.6vh,1.5rem)] last:pb-0">
              {i < steps.length - 1 && <span aria-hidden className={cn("absolute bottom-0 left-[15px] top-8 w-0.5 rounded-full", done ? "bg-white/80" : "bg-white/25")} />}
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-extrabold transition-colors",
                  done ? "bg-white text-[oklch(0.4_0.12_160)]" : on ? "bg-sky-300 text-[oklch(0.25_0.07_240)] shadow-[0_0_0_5px_rgb(125_211_252/0.3)]" : "border border-white/45 text-slate-100",
                )}
              >
                {done ? <Check className="size-4" /> : i + 1}
              </span>
              <button type="button" disabled={!done || !onSelect} onClick={() => onSelect?.(i)} className="min-w-0 text-left enabled:cursor-pointer enabled:hover:underline">
                <span className={cn("block text-sm font-bold leading-tight", on || done ? "text-white" : "text-slate-100")}>{s.title}</span>
                <span className="block text-xs leading-snug text-slate-100">{s.text}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
