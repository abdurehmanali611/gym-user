"use client";

import * as React from "react";
import PhoneInput, { getCountryCallingCode, isValidPhoneNumber, parsePhoneNumber, type Country } from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import { ChevronsUpDown, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const HOME: Country = "ET";

/** A stored number in international form, or empty when it cannot be read as one. */
export function toE164(phone: string): string {
  return (phone && parsePhoneNumber(phone, HOME)?.number) || "";
}

export { isValidPhoneNumber };

function Flag({ country }: { country?: Country }) {
  const Icon = country ? flags[country] : undefined;
  return (
    <span className="grid h-4 w-6 shrink-0 place-items-center overflow-hidden rounded-[3px] bg-muted [&_svg]:size-full">
      {Icon ? <Icon title={country!} /> : <Globe className="size-3.5!" />}
    </span>
  );
}

type CountrySelectProps = { value?: Country; onChange: (c?: Country) => void; options: { value?: Country; label: string; divider?: boolean }[]; disabled?: boolean };

function CountrySelect({ value, onChange, options, disabled }: CountrySelectProps) {
  const [open, setOpen] = React.useState(false);
  const countries = options.filter((o): o is { value: Country; label: string } => Boolean(o.value));
  return (
    // Modal, so that it also scrolls and takes focus when opened from inside a dialog.
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" disabled={disabled} aria-label={`Country: ${countries.find((c) => c.value === value)?.label ?? "international"}`} className="h-11 shrink-0 gap-1.5 rounded-xl px-2.5">
          <Flag country={value} />
          <ChevronsUpDown className="size-3.5 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 max-w-[calc(100vw-2rem)] p-0">
        <Command>
          <CommandInput placeholder="Search country or code…" />
          <CommandList>
            <CommandEmpty>No country matches.</CommandEmpty>
            <CommandGroup>
              {countries.map((c) => (
                <CommandItem
                  key={c.value}
                  value={`${c.label} +${getCountryCallingCode(c.value)} ${c.value}`}
                  data-checked={c.value === value}
                  className="cursor-pointer gap-2.5 rounded-lg"
                  onSelect={() => {
                    onChange(c.value);
                    setOpen(false);
                  }}
                >
                  <Flag country={c.value} />
                  <span className="min-w-0 flex-1 truncate font-medium">{c.label}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">+{getCountryCallingCode(c.value)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function NumberInput({ className, ...props }: React.ComponentProps<"input">) {
  return <Input {...props} className={cn("h-11 min-w-0 flex-1 rounded-xl tabular-nums", className)} />;
}

/** A phone number with its country. `value` is international form (`+2519…`), or empty. */
export function PhoneField({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  return (
    <PhoneInput
      id={id}
      className="flex min-w-0 gap-2"
      defaultCountry={HOME}
      flags={flags}
      value={value || undefined}
      onChange={(v) => onChange(v ?? "")}
      countrySelectComponent={CountrySelect}
      inputComponent={NumberInput}
      placeholder="91 123 4567"
      autoComplete="off"
      limitMaxLength
    />
  );
}
