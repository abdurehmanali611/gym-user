"use client";

import { tint } from "@/components/app/chart-bits";
import { DESK_METHODS } from "@/lib/pay-methods";
import { cn } from "@/lib/utils";

/** Cash, Telebirr or CBE, as three buttons. */
export function MethodPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Paid by" className="grid grid-cols-3 gap-2">
      {DESK_METHODS.map((m) => {
        const on = value === m.key;
        return (
          <button
            key={m.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(m.key)}
            style={tint(m.color)}
            className={cn(
              "gym-press flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-ring",
              on ? "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_16%,transparent)] ring-1 ring-[var(--tile)]" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            <m.icon className={cn("size-5", on && "text-[var(--tile)]")} />
            {m.label}
          </button>
        );
      })}
    </div>
  );
}
