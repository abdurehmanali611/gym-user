"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BarChart3, Boxes, Building2, CalendarDays, Check, CreditCard, DoorOpen, Eye, EyeOff, KeyRound, Layers, Megaphone, Users, Wallet, Wrench, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AUTH_LINK, AuthError, AuthShell } from "@/components/app/auth-shell";
import { CardHeading, SIGNUP_BODY, SIGNUP_FIELD, SIGNUP_HINT, SIGNUP_LABEL, SIGNUP_PRIMARY, SIGNUP_SECONDARY, StepRail, TONE, type Tone } from "@/components/app/signup-ui";
import { LogoUpload } from "@/components/app/logo-upload";
import { PaymentFields, type PaymentValues } from "@/components/app/payment-fields";
import { LoadingText, Spin } from "@/components/app/loaders";
import { api, ApiError, errMsg } from "@/lib/api";
import { isCloudinaryImageConfigured } from "@/lib/cloudinary";
import { money } from "@/lib/format";
import { GYM_MODULES, signupToken, type GymSignupStatus, type Quote } from "@/lib/gym-signup";
import { cn } from "@/lib/utils";

const STEPS: { title: string; text: string; heading: string; sub: string; icon: LucideIcon; tone: Tone; fields: string[] }[] = [
  { title: "Your gym", text: "Name, branch and TIN", heading: "About your gym", sub: "How your gym and first branch are listed.", icon: Building2, tone: "teal", fields: ["gym_name", "branch_name", "is_main", "tin", "member_limit", "logo_url"] },
  { title: "Modules", text: "Pick what you will use", heading: "Choose your modules", sub: "The price follows your choice.", icon: Layers, tone: "violet", fields: ["modules"] },
  { title: "Manager login", text: "Your first sign-in", heading: "Create the manager login", sub: "You will sign in with this once approved.", icon: KeyRound, tone: "gold", fields: ["manager_username", "manager_password", "confirm"] },
  { title: "Payment", text: "Send the setup payment", heading: "Setup payment", sub: "Pay the setup fee, then enter the reference.", icon: Wallet, tone: "green", fields: ["method", "reference"] },
];

const MODULE_LOOK: Record<string, { icon: LucideIcon; tone: Tone }> = {
  memberships: { icon: Users, tone: "teal" },
  access_control: { icon: DoorOpen, tone: "violet" },
  classes: { icon: CalendarDays, tone: "gold" },
  payments: { icon: CreditCard, tone: "green" },
  inventory: { icon: Boxes, tone: "gold" },
  hr: { icon: BarChart3, tone: "violet" },
  marketing: { icon: Megaphone, tone: "teal" },
  equipment: { icon: Wrench, tone: "teal" },
};

const EMPTY = {
  gym_name: "",
  branch_name: "",
  is_main: true,
  tin: "",
  member_limit: "200",
  logo_url: "",
  modules: ["memberships"] as string[],
  manager_username: "",
  manager_password: "",
  confirm: "",
  website: "",
};

type Errors = Record<string, string | undefined>;

/** Quote for the chosen modules and member limit, from the platform's pricing catalog. */
function useQuote(modules: string[], limit: number) {
  const key = limit >= 1 ? `${[...modules].sort().join(",")}|${limit}` : "";
  const [state, setState] = React.useState<{ key: string; quote: Quote | null; error: string | null }>({ key: "", quote: null, error: null });
  React.useEffect(() => {
    if (!key) return;
    let off = false;
    const [mods, max] = key.split("|");
    const t = setTimeout(() => {
      api<Quote>("/public/pricing/quote/", { auth: false, params: { modules: mods, member_limit: max } })
        .then((quote) => !off && setState({ key, quote, error: null }))
        .catch((e) => !off && setState({ key, quote: null, error: errMsg(e) }));
    }, 300);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [key]);
  const fresh = state.key === key;
  return { quote: fresh ? state.quote : null, error: fresh ? state.error : null, loading: Boolean(key) && !fresh };
}

function PriceStrip({ quote, loading, error }: ReturnType<typeof useQuote>) {
  if (!loading && !quote) return <AuthError>{error ?? "Enter a member limit to see the price."}</AuthError>;
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-[clamp(0.35rem,1vh,0.65rem)]" aria-live="polite">
      {quote ? (
        <>
          <p>
            <span className="block text-xs text-slate-300">Setup fee, paid now</span>
            <b className="text-xl font-extrabold tabular-nums text-sky-200">{money(quote.setup_fee)}</b>
          </p>
          <p className="text-right">
            <span className="block text-xs text-slate-300">Yearly fee, end of year</span>
            <b className="text-base font-bold tabular-nums text-slate-100">{money(quote.yearly_fee)}</b>
          </p>
        </>
      ) : (
        <p className="flex items-center gap-2 text-sm text-slate-300">
          <Spin className="text-primary" /> <LoadingText>Checking the price…</LoadingText>
        </p>
      )}
    </div>
  );
}

/** Public gym registration in four steps; ends on the waiting page. */
export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [f, setF] = React.useState(EMPTY);
  const [pay, setPay] = React.useState<PaymentValues>({ method: "telebirr", reference: "" });
  const [errors, setErrors] = React.useState<Errors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [show, setShow] = React.useState(false);
  const price = useQuote(f.modules, Number(f.member_limit));

  // A request that is already waiting (or rejected) belongs on the status page, not on a new form.
  React.useEffect(() => {
    if (signupToken.get()) router.replace("/signup/status");
  }, [router]);

  const set = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
    setFormError(null);
  };

  function validate(i: number): Errors {
    const e: Errors = {};
    if (i === 0) {
      if (!f.gym_name.trim()) e.gym_name = "Enter the gym name.";
      if (!f.branch_name.trim()) e.branch_name = "Enter the branch name.";
      if (!/^\d{10}$/.test(f.tin)) e.tin = "TIN must be exactly 10 digits.";
      else if (f.tin.startsWith("000")) e.tin = "TINs starting with 000 are reserved.";
      if (!(Number(f.member_limit) >= 1)) e.member_limit = "At least 1.";
    }
    if (i === 1 && !price.quote) e.modules = price.error ?? "Wait for the price to load.";
    if (i === 2) {
      if (!f.manager_username.trim()) e.manager_username = "Choose a username.";
      else if (!/^[\w.@+-]+$/.test(f.manager_username.trim())) e.manager_username = "Letters, digits and . _ - @ + only.";
      if (f.manager_password.length < 8) e.manager_password = "Use at least 8 characters.";
      if (f.confirm !== f.manager_password) e.confirm = "The passwords do not match.";
    }
    if (i === 3) {
      if (pay.reference.trim().length < 4) e.reference = "Enter the transaction reference.";
    }
    return e;
  }

  async function submit() {
    setBusy(true);
    setFormError(null);
    try {
      const r = await api<GymSignupStatus>("/public/gym-signups/", {
        method: "POST",
        auth: false,
        body: {
          gym_name: f.gym_name.trim(),
          branch_name: f.branch_name.trim(),
          is_main: f.is_main,
          tin: f.tin,
          member_limit: Number(f.member_limit),
          logo_url: f.logo_url,
          modules: f.modules,
          manager_username: f.manager_username.trim(),
          manager_password: f.manager_password,
          method: pay.method,
          reference: pay.reference.trim(),
          website: f.website,
        },
      });
      signupToken.set(r.token);
      toast.success("Registration sent for approval.");
      router.replace(`/signup/status?ref=${r.token}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setFormError("Too many attempts from this network. Please try again in an hour.");
      else if (err instanceof ApiError && err.errors) {
        const found: Errors = {};
        for (const s of STEPS) for (const k of s.fields) if (err.field(k)) found[k] = err.field(k);
        setErrors(found);
        // Go back to the first step that has a problem.
        const at = STEPS.findIndex((s) => s.fields.some((k) => found[k]));
        if (at >= 0) setStep(at);
        setFormError(errMsg(err));
      } else setFormError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  function next(e: React.FormEvent) {
    e.preventDefault();
    const found = validate(step);
    setErrors(found);
    if (Object.keys(found).length) return;
    setFormError(null);
    if (step < STEPS.length - 1) setStep(step + 1);
    else submit();
  }

  const text = (id: "gym_name" | "branch_name" | "tin" | "member_limit" | "manager_username", label: string, props: React.ComponentProps<"input">, hint?: string) => (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className={SIGNUP_LABEL}>
        {label}
      </Label>
      <Input
        id={id}
        className={SIGNUP_FIELD}
        value={f[id]}
        onChange={(e) => set(id, id === "tin" ? e.target.value.replace(/\D/g, "") : e.target.value)}
        aria-invalid={errors[id] ? true : undefined}
        {...props}
      />
      {errors[id] ? <p className="text-xs text-red-300">{errors[id]}</p> : hint ? <p className={SIGNUP_HINT}>{hint}</p> : null}
    </div>
  );

  const current = STEPS[step];
  const hasLogo = isCloudinaryImageConfigured();
  const last = step === STEPS.length - 1;

  return (
    <AuthShell
      wide
      rail={<StepRail title="Open your gym in" highlight="four short steps." steps={STEPS} current={step} onSelect={setStep} />}
      header={<CardHeading icon={current.icon} tone={current.tone} title={current.heading} subtitle={current.sub} aside={`${step + 1} of ${STEPS.length}`} progress={(step + 1) / STEPS.length} />}
      footer={
        <>
          <span className="text-slate-300">Already branch staff?</span>
          <Link href="/" className={AUTH_LINK}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={next} noValidate className={SIGNUP_BODY}>
        {step === 0 && (
          <div className={cn("gym-fade-in grid gap-x-5 gap-y-[clamp(0.85rem,2.8vh,1.5rem)]", hasLogo && "sm:grid-cols-[10.5rem_1fr]")}>
            {hasLogo ? <LogoUpload value={f.logo_url} onChange={(url) => set("logo_url", url)} onBusy={setUploading} /> : null}
            <div className="grid content-start gap-x-4 gap-y-[clamp(0.85rem,2.8vh,1.5rem)] sm:grid-cols-2">
              {text("gym_name", "Gym name", { placeholder: "e.g. Iron Works Gym", maxLength: 160, autoFocus: true })}
              {text("branch_name", "Branch name", { placeholder: "e.g. Bole branch", maxLength: 160 })}
              {text("tin", "TIN", { placeholder: "10 digits", inputMode: "numeric", maxLength: 10 }, f.tin ? `${f.tin.length} of 10 digits` : "Unique for each branch.")}
              {text("member_limit", "Member limit", { type: "number", min: 1 }, "Most active members.")}
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-[clamp(0.6rem,1.8vh,1rem)] sm:col-span-2">
                <span>
                  <span className="aura-label flex items-center text-sm font-bold">Main branch</span>
                  <span className={cn("block", SIGNUP_HINT)}>{f.is_main ? "This is the head branch of your gym" : "Not the head branch"}</span>
                </span>
                <Switch checked={f.is_main} onCheckedChange={(v) => set("is_main", v)} aria-label="Main branch" />
              </label>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="gym-fade-in flex flex-col gap-[clamp(0.55rem,2vh,1.25rem)]">
            <div className="grid grid-cols-2 gap-[clamp(0.45rem,1.2vh,0.65rem)]">
              {GYM_MODULES.map((m) => {
                const on = f.modules.includes(m.key);
                const look = MODULE_LOOK[m.key];
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    disabled={m.required}
                    title={m.description}
                    onClick={() => set("modules", on ? f.modules.filter((k) => k !== m.key) : [...f.modules, m.key])}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-[clamp(0.35rem,1.1vh,0.85rem)] text-left outline-none transition focus-visible:ring-2 focus-visible:ring-white/60 disabled:cursor-default",
                      on ? "border-[oklch(0.85_0.16_155/0.8)] bg-white/[0.09]" : "border-white/10 bg-white/[0.025] hover:border-white/25 hover:bg-white/[0.05]",
                    )}
                  >
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg ring-1", TONE[look.tone])}>
                      <look.icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{m.label}</span>
                      <span className={cn("block truncate", SIGNUP_HINT)}>{m.required ? "Always included" : m.description}</span>
                    </span>
                    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", on ? "border-transparent bg-[oklch(0.82_0.13_175)] text-[oklch(0.2_0.05_220)]" : "border-white/25")}>
                      {on ? <Check className="size-3" strokeWidth={3} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
            <PriceStrip {...price} />
            {errors.modules && !price.error ? <p className="text-xs text-red-300">{errors.modules}</p> : null}
          </div>
        )}

        {step === 2 && (
          <div className="gym-fade-in grid gap-x-4 gap-y-[clamp(0.85rem,2.8vh,1.5rem)] sm:grid-cols-2">
            <div className="sm:col-span-2">{text("manager_username", "Username", { placeholder: "e.g. mia.manager", autoComplete: "username", autoFocus: true, maxLength: 150 }, "Letters, digits and . _ - @ +")}</div>
            {(["manager_password", "confirm"] as const).map((id) => (
              <div key={id} className="min-w-0 space-y-1.5">
                <Label htmlFor={id} className={SIGNUP_LABEL}>
                  {id === "confirm" ? "Repeat password" : "Password"}
                </Label>
                <Input id={id} type={show ? "text" : "password"} className={SIGNUP_FIELD} value={f[id]} onChange={(e) => set(id, e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" aria-invalid={errors[id] ? true : undefined} />
                {errors[id] ? <p className="text-xs text-red-300">{errors[id]}</p> : null}
              </div>
            ))}
            <button type="button" onClick={() => setShow((v) => !v)} className="flex w-fit cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white">
              {show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />} {show ? "Hide passwords" : "Show passwords"}
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="gym-fade-in">
            {price.quote ? (
              <PaymentFields
                value={pay}
                onChange={(v) => {
                  setPay(v);
                  setErrors((e) => ({ ...e, reference: undefined }));
                  setFormError(null);
                }}
                setupFee={Number(price.quote.setup_fee)}
                yearlyFee={Number(price.quote.yearly_fee)}
                errors={errors}
              />
            ) : (
              <PriceStrip {...price} />
            )}
          </div>
        )}

        {/* Honeypot: people never see or fill this. */}
        <input type="text" name="website" value={f.website} onChange={(e) => set("website", e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-0 opacity-0" />

        {formError ? <AuthError>{formError}</AuthError> : null}

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)} className={SIGNUP_SECONDARY}>
              <ArrowLeft className="size-4" /> Back
            </button>
          )}
          <button type="submit" disabled={busy || uploading} className={cn(SIGNUP_PRIMARY, step === 0 ? "w-full" : "ml-auto min-w-48")}>
            {busy ? <Spin /> : null}
            {!last ? "Continue" : busy ? "Sending…" : "Send for approval"}
            {!last ? <ArrowRight className="size-4" /> : null}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}
