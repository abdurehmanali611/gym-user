"use client";

import * as React from "react";
import { Cable, Check, KeyRound, Pencil, Plus, RotateCw, Router, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { BRANDS, brandOf, deviceState, GREEN, MENU, type Brand, type DeviceState } from "@/components/app/door/shared";
import { Spin } from "@/components/app/loaders";
import { DialogBody, FormButtons, FormError, Section, type View } from "@/components/app/section-kit";
import { CopyButton, Empty, ErrorBox, FormRow, Loading } from "@/components/app/ui-bits";
import type { FetchState } from "@/hooks/use-fetch";
import { api, API_URL, errMsg } from "@/lib/api";
import { fieldErrors } from "@/lib/errors";
import { ago } from "@/lib/format";
import type { DoorDevice } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATE: Record<DeviceState, { label: string; color: string }> = {
  online: { label: "Online", color: GREEN },
  offline: { label: "Offline", color: "var(--alert)" },
  never: { label: "Not connected yet", color: MENU },
  off: { label: "Switched off", color: MENU },
};

/** The terminals at the entrance. */
export function Devices({ view, action, list, adding, setAdding, canEdit, canCreate, canDelete }: { view: View; action?: React.ReactNode; list: FetchState<DoorDevice[]>; adding: boolean; setAdding: (v: boolean) => void; canEdit: boolean; canCreate: boolean; canDelete: boolean }) {
  const [editing, setEditing] = React.useState<DoorDevice | null>(null);
  const [rotating, setRotating] = React.useState<DoorDevice | null>(null);
  const [setup, setSetup] = React.useState<DoorDevice | null>(null);
  const [doomed, setDoomed] = React.useState<DoorDevice | null>(null);
  const [busy, setBusy] = React.useState(false);
  const rows = list.data ?? [];

  async function rotate() {
    if (!rotating) return;
    setBusy(true);
    try {
      const d = await api<DoorDevice>(`/door/devices/${rotating.id}/rotate-token/`, { method: "POST", body: {} });
      setRotating(null);
      setSetup(d);
      list.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Section view={view} subtitle={!list.data ? "Finding devices…" : `${rows.length} ${rows.length === 1 ? "device" : "devices"} · works with ZKTeco and Hikvision terminals`} tools={action}>
        {list.error ? (
          <ErrorBox message={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty title="No devices" hint={canCreate ? "Add the door terminal to get the token its bridge connects with." : "The manager adds the door terminal."} />
        ) : (
          <ul className={cn("gym-fade-in grid gap-4 md:grid-cols-2", list.loading && "opacity-60")}>
            {rows.map((d) => (
              <DeviceCard key={d.id} device={d} onEdit={canEdit ? () => setEditing(d) : undefined} onRotate={canEdit ? () => setRotating(d) : undefined} onSetup={canEdit || canCreate ? () => setSetup(d) : undefined} onDelete={canDelete ? () => setDoomed(d) : undefined} />
            ))}
          </ul>
        )}
      </Section>

      <Dialog open={adding} onOpenChange={setAdding}>
        {adding && (
          <DeviceForm
            device={null}
            onClose={() => setAdding(false)}
            onSaved={(d) => {
              list.reload();
              setSetup(d);
            }}
          />
        )}
      </Dialog>
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <DeviceForm device={editing} onClose={() => setEditing(null)} onSaved={() => list.reload()} />}
      </Dialog>
      <Dialog open={Boolean(rotating)} onOpenChange={(o) => !o && setRotating(null)}>
        <DialogBody icon={RotateCw} color="var(--money)" title="New token" description="The old token stops working at once. The bridge cannot sync until you put the new one in its settings.">
          <p className="rounded-2xl border border-money/30 bg-money/10 px-4 py-3 font-semibold break-words">{rotating?.name}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl" onClick={() => setRotating(null)}>
              Keep the old one
            </Button>
            <Button type="button" className="gym-press h-11 rounded-xl font-semibold" disabled={busy} onClick={rotate}>
              <KeyRound /> {busy ? "Creating…" : "Create token"}
            </Button>
          </div>
        </DialogBody>
      </Dialog>
      <Dialog open={Boolean(setup)} onOpenChange={(o) => !o && setSetup(null)}>
        {setup && <BridgeSetup device={setup} onClose={() => setSetup(null)} />}
      </Dialog>
      <DeleteDevice device={doomed} onClose={() => setDoomed(null)} onDeleted={list.reload} />
    </>
  );
}

function DeviceCard({ device: d, onEdit, onRotate, onSetup, onDelete }: { device: DoorDevice; onEdit?: () => void; onRotate?: () => void; onSetup?: () => void; onDelete?: () => void }) {
  const state = deviceState(d);
  const look = STATE[state];
  const brand = brandOf(d.vendor);
  return (
    <li
      style={{ ...tint(look.color), "--other": state === "online" ? MENU : GREEN } as React.CSSProperties}
      className="gym-lift relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[color-mix(in_oklab,var(--tile)_42%,transparent)] bg-card shadow-[0_24px_44px_-32px_var(--tile)]"
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tile),var(--other))]" />
      <div className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_34%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--other)_26%,var(--card)))] p-4">
        <Router aria-hidden className="pointer-events-none absolute -bottom-7 right-10 size-24 -rotate-12 text-[var(--other)] opacity-[0.14]" />
        <span className="relative grid size-16 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,color-mix(in_oklab,var(--tile)_85%,#000),color-mix(in_oklab,var(--tile)_45%,#000))] text-white shadow-[0_14px_26px_-12px_var(--tile)]">
          <Router className="size-7" />
        </span>
        <div className="relative min-w-0 flex-1">
          <h3 className="line-clamp-2 break-words font-display text-xl font-semibold uppercase leading-tight tracking-wide">{d.name}</h3>
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--tile)_50%,transparent)] bg-background/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--tile)]">
            <span aria-hidden className={cn("size-1.5 rounded-full bg-[var(--tile)]", state === "online" && "animate-pulse")} />
            {look.label}
          </span>
        </div>
        {onDelete && (
          <Button variant="ghost" size="icon-sm" className="gym-press relative -mr-1 shrink-0 self-start rounded-lg text-muted-foreground hover:bg-alert/15 hover:text-alert" aria-label={`Delete ${d.name}`} title="Delete device" onClick={onDelete}>
            <Trash2 />
          </Button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3.5 p-4">
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full border bg-background/50 px-2.5 py-1 text-xs font-semibold">{brand === "other" ? d.vendor || "Brand not set" : BRANDS[brand].label}</span>
          <span className="min-w-0 break-all rounded-full border bg-background/50 px-2.5 py-1 font-mono text-xs text-muted-foreground">{d.serial}</span>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          {[
            ["Last seen", ago(d.last_seen_at)],
            ["Last sync", ago(d.last_sync_at)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--tile)_12%,transparent),color-mix(in_oklab,var(--other)_10%,transparent))] px-3.5 py-2.5">
              <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{label}</dt>
              <dd className="truncate font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {(onEdit || onRotate || onSetup) && (
          <div className="mt-auto flex gap-2">
            {onSetup && (
              <Button size="sm" className="gym-press h-10 flex-1 rounded-xl font-semibold" aria-label={`Bridge settings for ${d.name}`} onClick={onSetup}>
                <Cable /> Setup
              </Button>
            )}
            {onEdit && (
              <Button variant="outline" size="sm" className="gym-press h-10 flex-1 rounded-xl" aria-label={`Edit ${d.name}`} onClick={onEdit}>
                <Pencil /> Edit
              </Button>
            )}
            {onRotate && (
              <Button variant="outline" size="icon" className="gym-press size-10 shrink-0 rounded-xl" aria-label={`New token for ${d.name}`} title="New token" onClick={onRotate}>
                <RotateCw />
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function DeleteDevice({ device, onClose, onDeleted }: { device: DoorDevice | null; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function close() {
    setError(null);
    onClose();
  }

  async function remove() {
    if (!device) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/door/devices/${device.id}/`, { method: "DELETE" });
      toast.success("Device deleted.");
      onDeleted();
      onClose();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={Boolean(device)} onOpenChange={(o) => !o && !busy && close()}>
      {device && (
        <DialogBody icon={Trash2} color="var(--alert)" title="Delete device" description="This cannot be undone. Its token stops working at once. Past scans stay in the door log.">
          <p className="break-words rounded-2xl border border-alert/30 bg-alert/10 px-4 py-3 font-semibold">
            {device.name}
            <span className="block break-all font-mono text-xs font-normal text-muted-foreground">{device.serial}</span>
          </p>
          <p className="text-sm text-muted-foreground">The terminal itself keeps the people already on it, and new payments and blocks no longer reach it. Take it off the door, or add it again. To pause it only, use Edit and switch it off.</p>
          <FormError message={error} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="gym-press h-11 rounded-xl px-5" disabled={busy} onClick={close}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" className="gym-press h-11 rounded-xl px-4 font-semibold" disabled={busy} onClick={remove}>
              {busy ? <Spin /> : <Trash2 />} {busy ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogBody>
      )}
    </Dialog>
  );
}

function DeviceForm({ device, onClose, onSaved }: { device: DoorDevice | null; onClose: () => void; onSaved: (d: DoorDevice) => void }) {
  const [name, setName] = React.useState(device?.name ?? "");
  const [serial, setSerial] = React.useState(device?.serial ?? "");
  const [brand, setBrand] = React.useState<Brand>(device ? brandOf(device.vendor) : "zkteco");
  const [other, setOther] = React.useState(device && brandOf(device.vendor) === "other" ? device.vendor : "");
  const [active, setActive] = React.useState(device?.is_active ?? true);
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    const body = { name: name.trim(), serial: serial.trim(), vendor: brand === "other" ? other.trim() : BRANDS[brand].label, is_active: active };
    try {
      const d = device ? await api<DoorDevice>(`/door/devices/${device.id}/`, { method: "PATCH", body }) : await api<DoorDevice>("/door/devices/", { method: "POST", body });
      if (device) toast.success("Device saved.");
      onClose();
      onSaved(d);
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      setError(Object.keys(fields).length ? null : errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogBody icon={device ? Pencil : Plus} color="var(--indigo)" title={device ? "Edit device" : "Add door device"} description={device ? "Changing the brand here does not change the bridge: update its settings too." : "Next you get the bridge token and settings. The token is shown once."}>
      <form onSubmit={save} className="grid gap-4">
        <div className="grid gap-1.5">
          <p id="dv-brand" className="text-sm font-medium">
            Brand
          </p>
          <div role="radiogroup" aria-labelledby="dv-brand" className="grid grid-cols-3 gap-2">
            {(Object.keys(BRANDS) as Brand[]).map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={brand === key}
                onClick={() => setBrand(key)}
                style={tint(BRANDS[key].color)}
                className={cn(
                  "gym-press min-w-0 cursor-pointer rounded-2xl border px-2 py-3 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  brand === key ? "border-[var(--tile)] bg-[color-mix(in_oklab,var(--tile)_16%,transparent)]" : "hover:bg-muted",
                )}
              >
                <span className={cn("flex items-center justify-center gap-1 text-sm font-semibold", brand === key && "text-[var(--tile)]")}>
                  {brand === key && <Check className="size-3.5 shrink-0" />}
                  {BRANDS[key].label}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{BRANDS[key].hint}</span>
              </button>
            ))}
          </div>
          {errors.vendor && (
            <p role="alert" className="text-xs text-destructive">
              {errors.vendor}
            </p>
          )}
        </div>
        {brand === "other" && (
          <FormRow label="Brand name (optional)" htmlFor="dv-other" hint="The bridge supports ZKTeco and Hikvision today; another brand needs its own adapter.">
            <Input id="dv-other" className="h-11 rounded-xl" maxLength={40} value={other} onChange={(e) => setOther(e.target.value)} />
          </FormRow>
        )}
        <FormRow label="Name" htmlFor="dv-name" error={errors.name}>
          <Input id="dv-name" className="h-11 rounded-xl" placeholder="Front door" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} required />
        </FormRow>
        <FormRow label="Serial number" htmlFor="dv-serial" error={errors.serial} hint="Printed on the terminal, or shown in its menu.">
          <Input id="dv-serial" className="h-11 rounded-xl font-mono" maxLength={80} value={serial} onChange={(e) => setSerial(e.target.value)} required />
        </FormRow>
        {device && (
          <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-sm", active ? "border-success/50 bg-success/10" : "bg-muted/40")}>
            <Checkbox checked={active} onCheckedChange={(c) => setActive(c === true)} className="size-4.5 border-foreground/60" />
            <span>
              <span className="font-semibold">Switched on</span>
              <span className="block text-xs text-muted-foreground">When off, its bridge is refused and the terminal keeps its last list.</span>
            </span>
          </label>
        )}
        <FormError message={error} />
        <FormButtons onClose={onClose} busy={busy} label={device ? "Save changes" : "Add device"} />
      </form>
    </DialogBody>
  );
}

/** What goes into the bridge's `.env` at the gym. The terminal's own password is typed there, never here. */
function BridgeSetup({ device, onClose }: { device: DoorDevice; onClose: () => void }) {
  const [brand, setBrand] = React.useState<Brand>(() => (brandOf(device.vendor) === "hikvision" ? "hikvision" : "zkteco"));
  const env = [`GYM_API_URL=${API_URL}`, `BRIDGE_TOKEN=${device.token ?? "<token of this device>"}`, ...BRANDS[brand].env, "POLL_SECONDS=30"].join("\n");
  return (
    <DialogBody icon={Cable} color="var(--success)" title="Connect the bridge" description={`${device.name}: put these lines in the .env file of the door bridge on a computer at the gym.`}>
      {device.token ? (
        <div className="rounded-2xl border border-money/40 bg-money/10 p-3.5">
          <p className="text-sm font-semibold text-money">Copy the token now. It is shown only once.</p>
          <div className="mt-2 flex items-center gap-2 rounded-xl border bg-background px-3 py-2">
            <p className="min-w-0 flex-1 break-all font-mono text-xs" data-testid="bridge-token">
              {device.token}
            </p>
            <CopyButton value={device.token} label="Copy token" />
          </div>
        </div>
      ) : (
        <p className="rounded-2xl bg-muted/40 px-3.5 py-3 text-xs text-muted-foreground">The token was shown when it was created. If it is lost, make a new one from the device card.</p>
      )}
      <div role="radiogroup" aria-label="Terminal brand" className="grid grid-cols-2 gap-1 rounded-xl border bg-muted/40 p-1">
        {(["zkteco", "hikvision"] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={brand === key}
            onClick={() => setBrand(key)}
            className={cn(
              "h-9 cursor-pointer rounded-lg text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              brand === key ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {BRANDS[key].label}
          </button>
        ))}
      </div>
      <div className="min-w-0 rounded-2xl border bg-background">
        <div className="flex items-center justify-between border-b px-3.5 py-1.5">
          <span className="font-mono text-xs font-semibold text-muted-foreground">.env</span>
          <CopyButton value={env} label="Copy settings" />
        </div>
        <pre className="overflow-x-auto px-3.5 py-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all">{env}</pre>
      </div>
      <ol className="grid list-decimal gap-1 pl-5 text-xs text-muted-foreground">
        <li>Replace the address with the terminal&apos;s own, on the same network.</li>
        <li>
          Check the connection: <code className="font-mono text-foreground">python -m bridge.main --probe</code>
        </li>
        <li>
          Start it: <code className="font-mono text-foreground">python -m bridge.main</code>
        </li>
        <li>Enroll each finger or face on the terminal under the person&apos;s ID, and try one person before relying on it.</li>
      </ol>
      <Button type="button" className="gym-press h-11 rounded-xl font-semibold" onClick={onClose}>
        <Check /> {device.token ? "I have saved the token" : "Done"}
      </Button>
    </DialogBody>
  );
}
