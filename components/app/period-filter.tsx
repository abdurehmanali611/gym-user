"use client";

import * as React from "react";
import { startOfDay } from "date-fns";
import { CalendarCheck, CalendarDays, CalendarRange, ChevronsUpDown, Layers, Sun, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { date, isoDay } from "@/lib/format";
import { PERIODS, periodRange, periodTitle, type Period } from "@/lib/period";

const LOOK: Record<Period, { icon: LucideIcon; color: string }> = {
  day: { icon: Sun, color: "var(--money)" },
  month: { icon: CalendarDays, color: "var(--primary)" },
  quarter: { icon: Layers, color: "var(--info)" },
  half: { icon: CalendarRange, color: "var(--people)" },
  year: { icon: CalendarCheck, color: "var(--pink)" },
};

const FIRST_DAY = new Date(2020, 0, 1);

function Dot({ period }: { period: Period }) {
  const { icon: Icon, color } = LOOK[period];
  return (
    <span className="gym-dot grid size-7 shrink-0 place-items-center rounded-lg" style={{ "--tile": color } as React.CSSProperties}>
      <Icon className="size-4" />
    </span>
  );
}

/** A period combobox, plus a calendar that picks which day, month, quarter, half or year is shown. */
export function PeriodFilter({ period, anchor, onChange }: { period: Period; anchor: Date; onChange: (period: Period, anchor: Date) => void }) {
  const [listOpen, setListOpen] = React.useState(false);
  const [calendarOpen, setCalendarOpen] = React.useState(false);
  const [month, setMonth] = React.useState(anchor);
  const today = startOfDay(new Date());
  const { from, to } = periodRange(period, anchor);
  const current = PERIODS.find((p) => p.key === period)!;

  return (
    <div className="gym-chart gym-fade-in flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-3.5" style={{ "--tile": LOOK[period].color } as React.CSSProperties}>
      <div className="min-w-0 pl-1">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Showing</p>
        <p className="truncate text-sm font-semibold">{isoDay(from) === isoDay(to) ? date(isoDay(from)) : `${date(isoDay(from))} – ${date(isoDay(to))}`}</p>
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        <Popover open={listOpen} onOpenChange={setListOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" role="combobox" aria-expanded={listOpen} aria-label="Period" className="h-11 w-48 justify-start gap-2.5 rounded-xl px-2">
              <Dot period={period} />
              <span className="font-semibold">{current.label}</span>
              <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-60 p-0">
            <Command defaultValue={current.label}>
              <CommandInput placeholder="Search period…" />
              <CommandList>
                <CommandEmpty>No such period.</CommandEmpty>
                <CommandGroup>
                  {PERIODS.map((p) => (
                    <CommandItem
                      key={p.key}
                      value={p.label}
                      data-checked={p.key === period}
                      className="cursor-pointer gap-2.5 rounded-lg"
                      onSelect={() => {
                        onChange(p.key, anchor);
                        setListOpen(false);
                      }}
                    >
                      <Dot period={p.key} />
                      <span>
                        <span className="block font-semibold leading-tight">{p.label}</span>
                        <span className="block text-[11px] text-muted-foreground">{p.hint}</span>
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        <Popover
          open={calendarOpen}
          onOpenChange={(o) => {
            if (o) setMonth(anchor);
            setCalendarOpen(o);
          }}
        >
          <PopoverTrigger asChild>
            <Button variant="outline" className="h-11 min-w-56 justify-start gap-2.5 rounded-xl px-3 font-semibold">
              <CalendarDays style={{ color: LOOK[period].color }} />
              {periodTitle(period, anchor)}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-1.5">
            <p className="px-2 pt-1 text-xs text-muted-foreground">
              {period === "day" ? "Pick the day to show." : `Pick any day: its ${period === "half" ? "half year" : period} is shown.`}
            </p>
            <Calendar
              mode="single"
              captionLayout="dropdown"
              startMonth={FIRST_DAY}
              endMonth={today}
              disabled={{ after: today, before: FIRST_DAY }}
              selected={anchor}
              month={month}
              onMonthChange={setMonth}
              onSelect={(d) => {
                if (d) onChange(period, d);
                setCalendarOpen(false);
              }}
              className="[--cell-size:--spacing(9)]"
            />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
