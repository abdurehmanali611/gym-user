"use client";

import * as React from "react";
import { addYears, endOfYear, parseISO } from "date-fns";
import { CalendarDays, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TimePicker } from "@/components/app/time-picker";
import { date, isoDay } from "@/lib/format";
import { cn } from "@/lib/utils";

const FIRST_MONTH = new Date(2020, 0, 1);

/** A button that opens a calendar. `value` and `min` are `yyyy-mm-dd`, or empty. */
export function DatePicker({
  id,
  label,
  value,
  onChange,
  min,
  max,
  from = FIRST_MONTH,
  openOn,
  prefix,
  placeholder = "Pick a date",
  className,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (day: string) => void;
  min?: string;
  max?: string;
  /** The earliest month the calendar reaches. */
  from?: Date;
  /** The month shown while nothing is picked. */
  openOn?: Date;
  /** A word shown inside the button, before the date. */
  prefix?: string;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const selected = value ? parseISO(value) : undefined;
  return (
    // Modal, so that it also scrolls and takes focus when opened from inside a dialog.
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" aria-label={`${label}: ${value ? date(value) : "not set"}`} className={cn("h-11 min-w-0 justify-start gap-2 rounded-xl px-3 font-semibold", className)}>
          {/* With a word in front, a phone has no room for the icon as well. */}
          <CalendarDays className={cn("text-primary", prefix && "max-sm:hidden")} />
          {prefix && <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{prefix}</span>}
          <span className={cn("truncate", !value && "font-normal text-muted-foreground")}>{value ? date(value) : placeholder}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-1.5">
        <Calendar
          mode="single"
          captionLayout="dropdown"
          startMonth={from}
          endMonth={max ? parseISO(max) : endOfYear(addYears(new Date(), 2))}
          disabled={[...(min ? [{ before: parseISO(min) }] : []), ...(max ? [{ after: parseISO(max) }] : [])]}
          selected={selected}
          defaultMonth={selected ?? openOn ?? (min ? parseISO(min) : new Date())}
          onSelect={(d) => {
            if (d) onChange(isoDay(d));
            setOpen(false);
          }}
          className="[--cell-size:--spacing(9)]"
        />
      </PopoverContent>
    </Popover>
  );
}

/** True once both halves of a `yyyy-mm-ddThh:mm` value are filled in. */
export function isWholeDateTime(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value);
}

/** A calendar and a time side by side, holding one local `yyyy-mm-ddThh:mm` value (empty when unset). */
export function DateTimeField({
  id,
  label,
  value,
  onChange,
  min,
  placeholder,
  clearable,
  allowNow,
  defaultTime = "09:00",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  min?: string;
  placeholder?: string;
  clearable?: boolean;
  /** Whether the time board offers the current time. */
  allowNow?: boolean;
  /** The time filled in when only a date has been picked. */
  defaultTime?: string;
}) {
  const [day = "", time = ""] = value.split("T");
  return (
    <div className="flex min-w-0 gap-2">
      <DatePicker id={id} label={`${label} date`} value={day} min={min} placeholder={placeholder} className="flex-1" onChange={(d) => onChange(`${d}T${time || defaultTime}`)} />
      <TimePicker id={`${id}-time`} label={`${label} time`} value={time} allowNow={allowNow} onChange={(t) => onChange(`${day || isoDay(new Date())}T${t}`)} className="w-28 shrink-0" />
      {clearable && value && (
        <Button type="button" variant="ghost" size="icon" aria-label={`Clear ${label.toLowerCase()}`} className="size-11 shrink-0 rounded-xl text-muted-foreground" onClick={() => onChange("")}>
          <X />
        </Button>
      )}
    </div>
  );
}

export type Option = { value: string; label: string; hint?: string };

/** A searchable selector. */
export function Combobox({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = "Choose",
  searchPlaceholder = "Search…",
  empty = "Nothing matches.",
  className,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Option[];
  placeholder?: string;
  searchPlaceholder?: string;
  empty?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-label={`${label}: ${current?.label ?? placeholder}`} className={cn("h-11 w-full min-w-0 justify-between gap-2 rounded-xl px-3 font-semibold", className)}>
          <span className={cn("truncate", !current && "font-normal text-muted-foreground")}>{current?.label ?? placeholder}</span>
          <ChevronsUpDown className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-56 p-0">
        <Command defaultValue={current ? `${current.label} ${current.value}` : undefined}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{empty}</CommandEmpty>
            <CommandGroup>
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={`${o.label} ${o.value}`}
                  data-checked={o.value === value}
                  className="cursor-pointer rounded-lg"
                  onSelect={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{o.label}</span>
                    {o.hint && <span className="block truncate text-[11px] text-muted-foreground">{o.hint}</span>}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
