"use client";

import * as React from "react";
import { Check, Clock, Minus, Moon, Plus, Sun, Sunrise, Sunset, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { tint } from "@/components/app/chart-bits";
import { cn } from "@/lib/utils";

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const START = 9 * 60;

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

function partOfDay(hour: number): { label: string; icon: LucideIcon; color: string } {
  if (hour >= 5 && hour < 12) return { label: "Morning", icon: Sunrise, color: "var(--money)" };
  if (hour >= 12 && hour < 17) return { label: "Afternoon", icon: Sun, color: "var(--orange)" };
  if (hour >= 17 && hour < 21) return { label: "Evening", icon: Sunset, color: "var(--pink)" };
  return { label: "Night", icon: Moon, color: "var(--indigo)" };
}

/** A button that opens an hour and minute board. `value` is 24-hour `hh:mm`, or empty. */
export function TimePicker({ id, label, value, onChange, allowNow = true, className }: { id?: string; label: string; value: string; onChange: (time: string) => void; allowNow?: boolean; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const found = /^(\d{2}):(\d{2})/.exec(value);
  const total = found ? Number(found[1]) * 60 + Number(found[2]) : START;
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  const part = partOfDay(hour);
  const set = (minutes: number) => onChange(clock((minutes + 1440) % 1440));

  return (
    // Modal, so that it also scrolls and takes focus when opened from inside a dialog.
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" aria-label={`${label}: ${found ? clock(total) : "not set"}`} className={cn("h-11 min-w-0 justify-center gap-2 rounded-xl px-3 font-semibold tabular-nums", className)}>
          <Clock className="text-primary" />
          <span className={cn(!found && "font-normal text-muted-foreground")}>{found ? clock(total) : "--:--"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={8} style={tint(part.color)} className="max-h-(--radix-popover-content-available-height) w-76 max-w-[calc(100vw-1rem)] gap-3 overflow-y-auto rounded-2xl p-3 [scrollbar-width:none]">
        <div className="flex items-center gap-2 rounded-xl border border-[color-mix(in_oklab,var(--tile)_45%,var(--border))] bg-[color-mix(in_oklab,var(--tile)_16%,transparent)] p-2">
          <span className="gym-dot grid size-10 shrink-0 place-items-center rounded-xl">
            <part.icon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p aria-live="polite" className="font-display text-3xl font-semibold leading-none tabular-nums">{found ? clock(total) : "--:--"}</p>
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--tile)]">{found ? part.label : "Pick a time"}</p>
          </div>
          <Button type="button" variant="outline" size="icon" aria-label="One minute earlier" className="gym-press size-9 rounded-xl" onClick={() => set(total - 1)}>
            <Minus />
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label="One minute later" className="gym-press size-9 rounded-xl" onClick={() => set(total + 1)}>
            <Plus />
          </Button>
        </div>

        <Board title="Hour">
          {HOURS.map((h) => (
            <Cell key={h} label={`Hour ${pad(h)}`} on={Boolean(found) && h === hour} color={partOfDay(h).color} onPick={() => set(h * 60 + minute)}>
              {pad(h)}
            </Cell>
          ))}
        </Board>
        <Board title="Minute">
          {MINUTES.map((m) => (
            <Cell key={m} label={`Minute ${pad(m)}`} on={Boolean(found) && m === minute} color="var(--primary)" onPick={() => set(hour * 60 + m)}>
              :{pad(m)}
            </Cell>
          ))}
        </Board>

        <div className={cn("grid gap-2", allowNow && "grid-cols-2")}>
          {allowNow && (
            <Button
              type="button"
              variant="outline"
              className="gym-press h-10 rounded-xl"
              onClick={() => {
                const now = new Date();
                set(now.getHours() * 60 + now.getMinutes());
              }}
            >
              <Clock /> Now
            </Button>
          )}
          <Button
            type="button"
            className="gym-press h-10 rounded-xl font-semibold"
            onClick={() => {
              if (!found) set(total);
              setOpen(false);
            }}
          >
            <Check /> Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Board({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      <div className="grid grid-cols-6 gap-1">{children}</div>
    </div>
  );
}

function Cell({ label, on, color, onPick, children }: { label: string; on: boolean; color: string; onPick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onPick}
      style={tint(color)}
      className={cn(
        "h-8 cursor-pointer rounded-lg text-xs font-semibold tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        on ? "bg-[var(--tile)] text-primary-foreground shadow" : "bg-[color-mix(in_oklab,var(--tile)_20%,transparent)] hover:bg-[color-mix(in_oklab,var(--tile)_38%,transparent)]",
      )}
    >
      {children}
    </button>
  );
}
