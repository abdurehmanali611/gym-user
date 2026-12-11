"use client";

import * as React from "react";
import { AtSign, Award, Briefcase, Check, Fingerprint, KeyRound, Mail, Mars, ShieldCheck, UserRound, Venus, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { tint } from "@/components/app/chart-bits";
import { PhotoPicker } from "@/components/app/members/photo-picker";
import { isValidPhoneNumber, PhoneField, toE164 } from "@/components/app/phone-field";
import { Combobox } from "@/components/app/pickers";
import { FIELD, FormPart, FormShell, WithIcon } from "@/components/app/form-kit";
import { CertificateUpload } from "@/components/app/settings/certificate-upload";
import { FormRow } from "@/components/app/ui-bits";
import { api, errMsg } from "@/lib/api";
import { fieldErrors } from "@/lib/errors";
import { titleCase } from "@/lib/format";
import { roleLook } from "@/lib/role-look";
import type { CustomRole, Staff } from "@/lib/types";
import { cn } from "@/lib/utils";

export const BASE_ROLES = ["receptionist", "employee_trainer"];

const ROLE_ABOUT: Record<string, string> = { receptionist: "Front desk, in this web app", employee_trainer: "Coaching, in the trainer app" };

const GENDERS = [
  { value: "male", label: "Male", icon: Mars, color: "var(--info)" },
  { value: "female", label: "Female", icon: Venus, color: "var(--pink)" },
] as const;

/** One choice of a radio group, drawn as a card. */
function Choice({ name, value, checked, onPick, icon: Icon, title, about, color }: { name: string; value: string; checked: boolean; onPick: () => void; icon: LucideIcon; title: string; about?: string; color: string }) {
  return (
    <label
      style={tint(color)}
      className={cn(
        "gym-press flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 transition-all has-focus-visible:ring-2 has-focus-visible:ring-ring",
        checked
          ? "border-[var(--tile)] bg-[linear-gradient(135deg,color-mix(in_oklab,var(--tile)_28%,transparent),color-mix(in_oklab,var(--tile)_8%,transparent))] shadow-[0_14px_26px_-18px_var(--tile)]"
          : "border-border bg-background/50 hover:border-[color-mix(in_oklab,var(--tile)_55%,transparent)] hover:bg-[color-mix(in_oklab,var(--tile)_8%,transparent)]",
      )}
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={onPick} className="sr-only" />
      <span className="gym-dot grid size-9 shrink-0 place-items-center rounded-xl">
        <Icon className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        {about && <span className="block text-xs text-muted-foreground">{about}</span>}
      </span>
      <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", checked ? "border-[var(--tile)] bg-[var(--tile)] text-[#08110e]" : "border-muted-foreground/40")}>
        {checked && <Check className="size-3.5" />}
      </span>
    </label>
  );
}

export function StaffForm({ staff, roles, onClose, onSaved }: { staff: Staff | null; roles: CustomRole[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = React.useState({
    username: staff?.username ?? "",
    password: "",
    first_name: staff?.first_name ?? "",
    last_name: staff?.last_name ?? "",
    phone: toE164(staff?.phone ?? ""),
    role: staff ? (BASE_ROLES.includes(staff.role) ? staff.role : "") : "receptionist",
    custom: staff?.custom_role ? String(staff.custom_role) : "",
    email: staff?.email ?? "",
    gender: staff?.gender ?? "",
    specialty: staff?.specialty ?? "",
    years: staff?.years_experience != null ? String(staff.years_experience) : "",
    photo: staff?.photo_url ?? "",
  });
  const [consent, setConsent] = React.useState(staff?.biometric_consent ?? false);
  const [certificates, setCertificates] = React.useState<string[]>(staff?.certifications ?? []);
  // A stored number the field cannot read is left as it is unless someone types over it.
  const [typed, setTyped] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [photoBusy, setPhotoBusy] = React.useState(false);
  const [certBusy, setCertBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));

  const trainer = f.role === "employee_trainer";
  // Accounts made before these fields existed can still be edited without filling them all.
  const needed = !staff;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (photoBusy || certBusy) return setError("Wait for the upload to finish.");
    setError(null);
    const missing: Record<string, string> = {};
    if (f.phone && !isValidPhoneNumber(f.phone)) missing.phone = "Enter the whole phone number.";
    if (!f.role) missing.role = "Choose a role.";
    if (needed) {
      if (!f.gender) missing.gender = "Choose male or female.";
      if (!consent) missing.biometric_consent = "Their consent is needed to create the account.";
    }
    setErrors(missing);
    if (Object.keys(missing).length) return setError("Fill in the parts marked in red.");
    setBusy(true);
    const custom = roles.find((r) => String(r.id) === f.custom && r.base_role === f.role);
    const body: Record<string, unknown> = {
      first_name: f.first_name.trim(),
      last_name: f.last_name.trim(),
      phone: f.phone || (typed ? "" : (staff?.phone ?? "")),
      role: f.role,
      custom_role: custom?.id ?? null,
      email: f.email.trim(),
      gender: f.gender,
      specialty: f.specialty.trim(),
      years_experience: f.years === "" ? null : Number(f.years),
      photo_url: f.photo,
      certifications: certificates,
      biometric_consent: consent,
    };
    if (!staff) body.username = f.username.trim();
    if (f.password) body.password = f.password;
    try {
      if (staff) await api(`/staff/${staff.id}/`, { method: "PATCH", body });
      else await api("/staff/", { method: "POST", body });
      toast.success(staff ? "Staff updated." : "Staff account created.");
      onSaved();
      onClose();
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      setError(Object.keys(fields).length ? "Fill in the parts marked in red." : errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  const customs = roles.filter((r) => r.base_role === f.role);
  const fullName = `${f.first_name} ${f.last_name}`.trim();
  const look = roleLook(f.role || "receptionist");

  // What a new account still needs, part by part.
  const personal = [Boolean(f.first_name.trim()), ...(needed ? [Boolean(f.gender), consent] : [])];
  const professional = needed && trainer ? [Boolean(f.specialty.trim()), f.years !== ""] : [];
  const access = staff ? [] : [Boolean(f.username.trim()), f.password.length >= 8];
  const checks = [...personal, ...professional, ...access];
  const filled = checks.filter(Boolean).length;
  const complete = (list: boolean[]) => list.every(Boolean);
  const uploading = photoBusy || certBusy;
  const problem = (text: string | undefined) =>
    text && (
      <p role="alert" className="text-xs text-destructive">
        {text}
      </p>
    );

  return (
    <FormShell
      color={look.color}
      name={fullName}
      photo={f.photo}
      fallbackTitle={staff ? "Edit staff" : "Add staff"}
      badge={
        f.role && (
          <>
            <look.icon className="size-3.5" /> {titleCase(f.role)}
            {f.specialty.trim() && <span className="max-w-40 truncate font-medium text-foreground">· {f.specialty.trim()}</span>}
          </>
        )
      }
      description={staff ? "Leave the password empty to keep it." : trainer ? "They sign in to the trainer app with this username and password." : "They sign in with this username and password, and can change it whenever they like."}
      editing={Boolean(staff)}
      progress={staff ? undefined : { filled, total: checks.length }}
      onSubmit={save}
      onClose={onClose}
      error={error}
      busy={busy}
      uploading={uploading}
      submitLabel={staff ? "Save changes" : "Create account"}
    >
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Role">
          {BASE_ROLES.map((r) => {
            const look = roleLook(r);
            return <Choice key={r} name="staff-role" value={r} checked={f.role === r} onPick={() => setF((x) => ({ ...x, role: r, custom: "" }))} icon={look.icon} color={look.color} title={titleCase(r)} about={ROLE_ABOUT[r]} />;
          })}
        </div>
        {problem(errors.role)}

        <FormPart step={1} done={complete(personal)} icon={UserRound} title="Personal details" hint="Who they are and how to reach them." color="var(--primary)">
          <div className="grid content-start gap-4 sm:col-span-2 sm:grid-cols-[13rem_minmax(0,1fr)]">
            <div className="grid content-start gap-1.5">
              <PhotoPicker name={`${f.first_name} ${f.last_name}`.trim()} value={f.photo} onChange={(url) => set("photo", url)} onBusy={setPhotoBusy} label="Staff photo" note="Optional · upload or use the camera" folder="staff" />
              {problem(errors.photo_url)}
            </div>
            <div className="grid content-start gap-4 sm:grid-cols-2">
              <FormRow label="First name" required error={errors.first_name} htmlFor="sf">
                <Input id="sf" className={FIELD} value={f.first_name} onChange={(e) => set("first_name", e.target.value)} required />
              </FormRow>
              <FormRow label="Last name" error={errors.last_name} htmlFor="sl">
                <Input id="sl" className={FIELD} value={f.last_name} onChange={(e) => set("last_name", e.target.value)} />
              </FormRow>
              <div className="grid gap-1.5 sm:col-span-2">
                <p id="sg" className="text-sm font-medium">
                  Gender
                  {needed && (
                    <span aria-hidden className="text-destructive">
                      *
                    </span>
                  )}
                </p>
                <div role="radiogroup" aria-labelledby="sg" className="grid grid-cols-2 gap-2">
                  {GENDERS.map((g) => (
                    <Choice key={g.value} name="staff-gender" value={g.value} checked={f.gender === g.value} onPick={() => set("gender", g.value)} icon={g.icon} color={g.color} title={g.label} />
                  ))}
                </div>
                {problem(errors.gender)}
              </div>
              <FormRow label="Phone" className="min-w-0 sm:col-span-2" error={errors.phone} htmlFor="sp" hint={staff?.phone && !toE164(staff.phone) && !typed ? `Saved as ${staff.phone}` : undefined}>
                <PhoneField
                  id="sp"
                  value={f.phone}
                  onChange={(v) => {
                    if (v !== f.phone) setTyped(true);
                    set("phone", v);
                  }}
                />
              </FormRow>
              <FormRow label="Email (optional)" className="sm:col-span-2" error={errors.email} htmlFor="se">
                <WithIcon icon={Mail} id="se" type="email" placeholder="name@example.com" value={f.email} onChange={(e) => set("email", e.target.value)} />
              </FormRow>
            </div>
          </div>
        </FormPart>

        <div className="grid gap-1.5">
          <label style={tint(consent ? "var(--success)" : "var(--money)")} className="gym-press flex cursor-pointer items-center gap-3.5 rounded-3xl border-2 border-[color-mix(in_oklab,var(--tile)_55%,transparent)] bg-[linear-gradient(120deg,color-mix(in_oklab,var(--tile)_18%,transparent),transparent_75%)] p-4 has-focus-visible:ring-2 has-focus-visible:ring-ring">
            <span className="gym-dot grid size-12 shrink-0 place-items-center rounded-2xl">
              <Fingerprint className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold uppercase tracking-[0.08em]">
                Biometric consent
                {needed && (
                  <span aria-hidden className="text-destructive">
                    *
                  </span>
                )}
              </span>
              <span className="block text-xs text-muted-foreground">They agree to a fingerprint or face being enrolled on the door device, so their attendance is recorded.</span>
              {staff?.machine_id && <span className="mt-1 block text-xs font-semibold text-[var(--tile)]">Door ID #{staff.machine_id}</span>}
            </span>
            <Checkbox checked={consent} onCheckedChange={(c) => setConsent(c === true)} className="size-6 shrink-0 border-foreground/60" aria-label="Biometric consent" />
          </label>
          {problem(errors.biometric_consent)}
        </div>

        <FormPart step={2} done={professional.length > 0 && complete(professional)} optional={!professional.length} icon={Briefcase} title="Professional details" hint={trainer ? "Shown on the trainer's page." : "Optional for front desk staff."} color="var(--orange)">
          <FormRow label="Speciality" required={needed && trainer} error={errors.specialty} htmlFor="ssp">
            <WithIcon icon={Award} id="ssp" maxLength={120} placeholder={trainer ? "e.g. Strength training" : "e.g. Customer care"} value={f.specialty} onChange={(e) => set("specialty", e.target.value)} required={needed && trainer} />
          </FormRow>
          <FormRow label="Years of experience" required={needed && trainer} error={errors.years_experience} htmlFor="sy">
            <WithIcon icon={Briefcase} id="sy" type="number" inputMode="numeric" min={0} max={60} step={1} placeholder="0" value={f.years} onChange={(e) => set("years", e.target.value)} required={needed && trainer} />
          </FormRow>
          <div className="grid gap-1.5 sm:col-span-2">
            <p className="text-sm font-medium">
              Certifications <span className="font-normal text-muted-foreground">(optional)</span>
            </p>
            <CertificateUpload value={certificates} onChange={setCertificates} onBusy={setCertBusy} />
            {problem(errors.certifications)}
          </div>
        </FormPart>

        <FormPart step={3} done={complete(access)} icon={ShieldCheck} title="Sign-in & access" hint="What they use to get in." color="var(--info)">
          <FormRow label="Username" required={!staff} className="min-w-0" error={errors.username} htmlFor="su">
            <WithIcon icon={AtSign} id="su" autoComplete="off" value={f.username} onChange={(e) => set("username", e.target.value)} disabled={Boolean(staff)} required />
          </FormRow>
          <FormRow label={staff ? "New password (optional)" : "Password"} required={!staff} error={errors.password} htmlFor="spw" hint="At least 8 characters.">
            <WithIcon icon={KeyRound} id="spw" type="password" autoComplete="new-password" minLength={8} value={f.password} onChange={(e) => set("password", e.target.value)} required={!staff} />
          </FormRow>
          {customs.length > 0 && (
            <FormRow label="Custom permissions (optional)" className="sm:col-span-2" error={errors.custom_role} htmlFor="sc">
              <Combobox
                id="sc"
                label="Custom permissions"
                value={f.custom}
                onChange={(v) => set("custom", v)}
                options={[{ value: "", label: `Standard ${titleCase(f.role).toLowerCase()}` }, ...customs.map((r) => ({ value: String(r.id), label: r.name }))]}
                searchPlaceholder="Search roles…"
              />
            </FormRow>
          )}
        </FormPart>

    </FormShell>
  );
}
