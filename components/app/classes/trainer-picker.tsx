"use client";

import * as React from "react";
import { ChevronsUpDown, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { TrainerOption } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The trainers already on a class, so they stay listed even if the branch list no longer has them. */
type Current = { trainers: number[]; trainer_name?: string | null } | null;

/** Choose everyone who leads a class, several at once. The list stays open while you tick. */
export function TrainersPicker({ id, trainers, current, value, onChange }: { id: string; trainers: TrainerOption[]; current: Current; value: number[]; onChange: (v: number[]) => void }) {
  const [open, setOpen] = React.useState(false);
  const names = current?.trainer_name?.split(", ") ?? [];
  const kept = (current?.trainers ?? [])
    .map((t, i) => ({ id: t, name: names[i] ?? "Current trainer", hint: "On this class" }))
    .filter((k) => !trainers.some((t) => t.id === k.id));
  const options = [...kept, ...trainers.map((t) => ({ id: t.id, name: t.name, hint: `${t.clients} active ${t.clients === 1 ? "client" : "clients"}` }))];
  const chosen = value.map((v) => options.find((o) => o.id === v)).filter((o) => o !== undefined);
  const toggle = (t: number) => onChange(value.includes(t) ? value.filter((v) => v !== t) : [...value, t]);
  const label = chosen.length === 0 ? "No trainer" : chosen.length === 1 ? chosen[0].name : `${chosen.length} trainers`;

  return (
    <div className="grid min-w-0 gap-2">
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger asChild>
          <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-label={`Trainers: ${label}`} className="h-11 w-full min-w-0 justify-between gap-2 rounded-xl px-3 font-semibold">
            <span className="flex min-w-0 items-center gap-2">
              <Users className="text-muted-foreground" />
              <span className={cn("truncate", !chosen.length && "font-normal text-muted-foreground")}>{label}</span>
            </span>
            <ChevronsUpDown className="text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-64 p-0">
          <Command>
            <CommandInput placeholder="Search trainers…" />
            <CommandList>
              <CommandEmpty>No trainer matches.</CommandEmpty>
              <CommandGroup>
                {options.map((o) => (
                  <CommandItem key={o.id} value={`${o.name} ${o.id}`} data-checked={value.includes(o.id)} aria-label={`${o.name}${value.includes(o.id) ? ", chosen" : ""}`} className="cursor-pointer rounded-lg" onSelect={() => toggle(o.id)}>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{o.name}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{o.hint}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {chosen.map((o) => (
            <li key={o.id} className="flex max-w-full items-center gap-1 rounded-full bg-primary/15 py-1 pl-2.5 pr-1 text-xs font-semibold text-primary ring-1 ring-primary/25">
              <span className="truncate">{o.name}</span>
              <button type="button" aria-label={`Remove ${o.name}`} onClick={() => toggle(o.id)} className="grid size-5 shrink-0 cursor-pointer place-items-center rounded-full outline-none hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring">
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
