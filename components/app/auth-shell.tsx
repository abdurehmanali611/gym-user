"use client";

import * as React from "react";
import Image from "next/image";
import { CalendarDays, DoorOpen, LogIn, Users, Wallet } from "lucide-react";
import { Bricolage_Grotesque, Manrope } from "next/font/google";

import { cn } from "@/lib/utils";
import { Spin } from "@/components/app/loaders";

// Public pages (sign-in, gym sign-up). Layout and finish follow the pharmacy sign-in page;
// the colours are AuraFit's own (teal, gold, violet). The `aura-*` classes live in globals.css.
const manrope = Manrope({ subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"] });

export const AUTH_FIELD =
  "aura-field h-11 w-full rounded-full px-5 text-sm placeholder:text-slate-400 md:text-sm [@media(max-height:570px)]:h-10";
export const AUTH_PANEL =
  "space-y-2 rounded-3xl border p-4 ring-1 ring-white/5 [@media(max-height:570px)]:space-y-1.5 [@media(max-height:570px)]:p-3";
export const AUTH_LABEL_WARM = "aura-label flex items-center text-[13px] font-bold";
export const AUTH_LABEL_COOL = "aura-label flex items-center text-[13px] font-bold";
export const AUTH_LINK = "aura-mix font-extrabold underline underline-offset-4 transition-colors hover:text-white";
export const AUTH_FORM =
  "flex flex-col gap-3.5 px-8 pb-5 pt-5 max-sm:px-5 [@media(max-height:570px)]:gap-2.5 [@media(max-height:570px)]:pb-4 [@media(max-height:570px)]:pt-3";
export const AUTH_BUTTON =
  "aura-button inline-flex h-11 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-bold tracking-wide text-[oklch(0.17_0.04_165)] outline-none transition hover:brightness-110 focus-visible:ring-[3px] focus-visible:ring-[oklch(0.9_0.15_150/0.6)] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60";

const FEATURES = [
  { icon: Users, title: "Members & plans", text: "Register, renew and track every member.", tone: "bg-sky-400/15 text-sky-300 ring-sky-300/30" },
  { icon: Wallet, title: "Payments & walk-ins", text: "Approve payments and sell day passes.", tone: "bg-sky-200/15 text-sky-200 ring-sky-200/30" },
  { icon: CalendarDays, title: "Events, classes & trainers", text: "Schedules, bookings and attendance.", tone: "bg-blue-400/15 text-blue-300 ring-blue-300/30" },
  { icon: DoorOpen, title: "Door access", text: "Live entries and who is let in.", tone: "bg-cyan-400/15 text-cyan-300 ring-cyan-300/30" },
];

export function AuthError({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-400/35 bg-red-500/10 px-4 py-2.5 text-sm leading-snug text-red-200">
      {children}
    </div>
  );
}

export function AuthSubmit({ busy, children, busyLabel }: { busy: boolean; children: React.ReactNode; busyLabel: string }) {
  return (
    <button type="submit" disabled={busy} className={AUTH_BUTTON}>
      {busy ? <Spin /> : null}
      {busy ? busyLabel : children}
    </button>
  );
}

function BrandLogo({ className }: { className?: string }) {
  return (
    <div className={cn("aura-mark-glow w-52 rounded-[2rem] bg-white px-4 py-2.5 ring-1 ring-white/45", className)}>
      <Image src="/assets/aurafit-logo.png" alt="AuraFit Gym Management System" width={1020} height={336} priority className="h-auto w-full" />
    </div>
  );
}

function Orb({ className }: { className: string }) {
  return <div aria-hidden className={cn("pointer-events-none absolute rounded-full blur-3xl", className)} />;
}

/** Brand rail on the left, a glass card on the right; fills one screen. */
export function AuthShell({
  eyebrow,
  title,
  description,
  footer,
  children,
  wide = false,
  rail,
  header,
}: {
  eyebrow?: string;
  title?: string;
  description?: string;
  footer: React.ReactNode;
  children: React.ReactNode;
  /** The sign-up pages: a wider card. */
  wide?: boolean;
  /** Replaces the middle of the brand panel (the sign-up shows its steps there). */
  rail?: React.ReactNode;
  /** Replaces the centred card header. */
  header?: React.ReactNode;
}) {
  const display = { fontFamily: bricolage.style.fontFamily };
  return (
    <main className={cn("dark flex h-dvh flex-col overflow-hidden text-white lg:grid lg:grid-cols-[minmax(300px,40%)_1fr]", manrope.className)}>
      <aside className="aura-rail relative hidden min-h-0 overflow-hidden lg:flex lg:flex-col lg:justify-between lg:gap-6 lg:px-12 lg:py-[clamp(1.5rem,7vh,3.5rem)]">
        <Orb className="aura-orb -left-16 -top-10 size-96 bg-[oklch(0.7_0.1_160/0.22)]" />
        <Orb className="aura-orb -bottom-16 right-[-20%] size-96 bg-[oklch(0.75_0.1_125/0.2)]" />
        <div aria-hidden className="aura-grid pointer-events-none absolute inset-0 opacity-[0.18]" />

        <div className="aura-rise relative flex justify-center">
          <BrandLogo />
        </div>

        {rail ?? (
        <div className="aura-rise relative flex max-w-sm flex-col gap-[clamp(1rem,3.5vh,1.75rem)] [animation-delay:120ms]">
          <p className="flex w-fit items-center gap-2 rounded-full border border-white/20 bg-black/35 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider shadow-[0_8px_20px_-12px_rgb(0_0_0/0.6)] backdrop-blur">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full rounded-full bg-pink-300 opacity-80 motion-safe:animate-ping" />
              <span className="relative inline-flex size-2 rounded-full bg-pink-300" />
            </span>
            <span className="aura-mix">Staff portal</span>
          </p>
          <h1 className="text-balance text-[2.15rem] font-extrabold leading-[1.1] tracking-tight text-white" style={display}>
            Quiet, sharp control <span className="aura-highlight">for every gym role.</span>
          </h1>
          <ul className="flex flex-col gap-3.5">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex items-center gap-3.5">
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl ring-1", f.tone)}>
                  <f.icon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold leading-tight text-white">{f.title}</span>
                  <span className="block text-[13px] leading-snug text-slate-300">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        )}

        <a
          href="https://www.apexsolutionhub.com/Contact"
          target="_blank"
          rel="noopener noreferrer"
          className="relative w-fit self-center rounded text-xs font-extrabold uppercase tracking-[0.18em] aura-mix underline-offset-4 outline-none transition-colors hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-white/70"
        >
          Apex Solution
        </a>
      </aside>

      {/* Scrolls only if a window is too short to hold the card at all. */}
      <section className="aura-night relative flex min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <Orb className="aura-orb left-1/2 top-[-10%] size-96 -translate-x-1/2 bg-[oklch(0.75_0.15_172/0.16)]" />
          <Orb className="aura-orb -bottom-24 -right-8 size-96 bg-[oklch(0.8_0.15_160/0.13)]" />
          <Orb className="aura-orb -bottom-16 -left-16 size-80 bg-[oklch(0.7_0.12_185/0.1)]" />
        </div>

        <div className={cn("relative m-auto flex w-full flex-col items-center gap-4", wide ? "max-w-[43rem]" : "max-w-[28rem]")}>
          <BrandLogo className={cn("w-48 lg:hidden [@media(max-height:760px)]:w-36", wide && "[@media(max-height:860px)]:hidden")} />

          <div className={cn("aura-card aura-rise w-full overflow-hidden rounded-[1.75rem]", wide && "flex min-h-[min(42rem,calc(100dvh-2rem))] flex-col")}>
            {header ?? (
              <header className="aura-band flex flex-col items-center gap-2.5 border-b px-8 pb-5 pt-7 text-center max-sm:px-5 [@media(max-height:570px)]:gap-1.5 [@media(max-height:570px)]:pb-3 [@media(max-height:570px)]:pt-5">
                <span aria-hidden className="grid size-11 place-items-center rounded-2xl bg-sky-400/15 text-sky-300 ring-1 ring-sky-300/30 [@media(max-height:570px)]:hidden">
                  <LogIn className="size-5" />
                </span>
                <h2 className="aura-title text-[1.85rem] font-extrabold leading-tight tracking-tight" style={display}>
                  {title}
                </h2>
                <p className="max-w-[21rem] text-balance text-[14px] leading-relaxed text-slate-300 [@media(max-height:570px)]:text-[13px]">
                  {description}
                </p>
              </header>
            )}

            {wide ? <div className="flex flex-1 flex-col justify-center">{children}</div> : children}

            <footer
              className={cn(
                "aura-band flex flex-wrap items-center justify-center gap-x-2 border-t px-8 py-[1.15rem] text-center text-sm max-sm:px-5 [@media(max-height:570px)]:py-3",
                wide && "py-3 [@media(max-height:570px)]:py-2.5",
              )}
            >
              {footer}
            </footer>
          </div>
        </div>
      </section>
    </main>
  );
}

export const authDisplay = () => ({ fontFamily: bricolage.style.fontFamily });
