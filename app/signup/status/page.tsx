"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, MessageCircle, RefreshCw, SearchX, XCircle, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { AUTH_LINK, AuthError, AuthShell } from "@/components/app/auth-shell";
import { CardHeading, SIGNUP_BODY, SIGNUP_PRIMARY, StepRail, type Tone } from "@/components/app/signup-ui";
import { PaymentFields, type PaymentValues } from "@/components/app/payment-fields";
import { Dots, LoadingText, Orbit, Spin } from "@/components/app/loaders";
import { api, ApiError, errMsg } from "@/lib/api";
import { dateTime, money } from "@/lib/format";
import { APEX_WHATSAPP, PAY_METHODS, signupToken, type GymSignupStatus } from "@/lib/gym-signup";
import { cn } from "@/lib/utils";

const POLL_SECONDS = 30;

function Support() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-300">
      <span>Need help? WhatsApp Apex:</span>
      {APEX_WHATSAPP.map((w) => (
        <a key={w.wa} href={`https://wa.me/${w.wa}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-bold text-sky-300 hover:underline">
          <MessageCircle className="size-3.5" /> {w.label}
        </a>
      ))}
    </div>
  );
}

const TIMELINE = [
  { title: "Registration sent", text: "Your details and payment arrived" },
  { title: "Payment review", text: "Apex Solution checks the transfer" },
  { title: "Gym opened", text: "Sign in with your manager login" },
];

/** Waiting, approved and rejected states of a gym registration. Survives refresh; checks every 30 seconds. */
export default function SignupStatusPage() {
  const router = useRouter();
  const [token, setToken] = React.useState<string | null>(null);
  const [data, setData] = React.useState<GymSignupStatus | null>(null);
  const [missing, setMissing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [left, setLeft] = React.useState(POLL_SECONDS);

  // The request is identified by ?ref= (a shared or bookmarked link) or by what this browser saved.
  React.useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref") || signupToken.get();
    if (!ref) {
      router.replace("/signup");
      return;
    }
    signupToken.set(ref);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read from the browser after mount
    setToken(ref);
  }, [router]);

  const check = React.useCallback(async () => {
    if (!token) return;
    setChecking(true);
    try {
      const r = await api<GymSignupStatus>(`/public/gym-signups/${encodeURIComponent(token)}/`, { auth: false });
      setData(r);
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        signupToken.clear();
        setMissing(true);
      } else setError(errMsg(e));
    } finally {
      setChecking(false);
      setLeft(POLL_SECONDS);
    }
  }, [token]);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load of the status
    check();
  }, [check]);

  const status = data?.status;
  React.useEffect(() => {
    if (status !== "pending" && !(error && !data)) return;
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [status, error, data]);
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the countdown reached zero
    if (left <= 0) check();
  }, [left, check]);

  // Approved: forget the request and move on to sign-in.
  React.useEffect(() => {
    if (status !== "approved") return;
    signupToken.clear();
    toast.success("Your gym is approved. Sign in with your manager login.");
    const t = setTimeout(() => router.replace("/"), 4000);
    return () => clearTimeout(t);
  }, [status, router]);

  const view = missing ? "missing" : !data ? "loading" : data.status;
  const head = (
    {
      loading: { icon: RefreshCw, tone: "teal", title: "Checking your request", sub: "One moment while we look it up." },
      missing: { icon: SearchX, tone: "violet", title: "Request not found", sub: "This link does not match a registration." },
      pending: { icon: Clock, tone: "gold", title: "Waiting for approval", sub: "You can leave this page open or come back." },
      approved: { icon: CheckCircle2, tone: "green", title: "Approved", sub: "Taking you to sign in…" },
      rejected: { icon: XCircle, tone: "rose", title: "Payment rejected", sub: "Fix it below and send it again." },
    } satisfies Record<string, { icon: LucideIcon; tone: Tone; title: string; sub: string }>
  )[view];
  const stage = view === "approved" ? 3 : view === "missing" ? 0 : 1;

  return (
    <AuthShell
      wide
      rail={<StepRail title="Your gym is" highlight={view === "approved" ? "ready to open." : "almost there."} steps={TIMELINE} current={stage} />}
      header={<CardHeading icon={head.icon} tone={head.tone} title={head.title} subtitle={head.sub} aside={data?.gym_name} />}
      footer={
        <>
          <span className="text-slate-300">Already approved?</span>
          <Link href="/" className={AUTH_LINK}>
            Sign in
          </Link>
        </>
      }
    >
      {view === "loading" && (
        <div className={cn(SIGNUP_BODY, "min-h-40 items-center justify-center")}>
          {error ? (
            <>
              <AuthError>{error}</AuthError>
              <p className="text-xs text-slate-300">Trying again in {Math.max(0, left)} s.</p>
            </>
          ) : (
            <div role="status" className="flex flex-col items-center gap-3">
              <Orbit>
                <Clock className="size-6" />
              </Orbit>
              <LoadingText className="text-sm">Looking up your request…</LoadingText>
              <Dots />
            </div>
          )}
        </div>
      )}

      {view === "missing" && (
        <div className={SIGNUP_BODY}>
          <Link href="/signup" className={SIGNUP_PRIMARY}>
            Start a new registration
          </Link>
        </div>
      )}

      {view === "pending" && data && (
        <div className={SIGNUP_BODY}>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04]">
            <div className="flex items-end justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">Setup fee sent for review</p>
                <p className="text-2xl font-extrabold tabular-nums leading-tight text-sky-200">{money(data.setup_fee)}</p>
              </div>
              <p className="text-right text-xs leading-relaxed text-slate-300">
                {PAY_METHODS.find((m) => m.key === data.method)?.label ?? data.method}
                <br />
                <b className="font-mono font-semibold text-slate-100">{data.reference}</b>
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-3 border-t sm:grid-cols-3 border-dashed border-white/15 px-4 py-2.5 text-[13px]">
              {[
                ["Branch", data.branch_name],
                ["TIN", data.tin],
                ["Sent", dateTime(data.submitted_at)],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-[11px] text-slate-300">{k}</dt>
                  <dd className="truncate font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-xs text-slate-300">
              <span aria-live="polite" className={error ? "text-red-300" : undefined}>
                {error ?? `Checking again in ${Math.max(0, left)} s`}
              </span>
              <button type="button" onClick={() => check()} disabled={checking} className="flex cursor-pointer items-center gap-1.5 font-bold text-sky-300 hover:underline disabled:opacity-60">
                <RefreshCw className={cn("size-3.5", checking && "animate-spin")} /> Check now
              </button>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-white/10">
              <div className="aura-button h-full rounded-full transition-[width] duration-1000 ease-linear motion-reduce:transition-none" style={{ width: `${(Math.max(0, left) / POLL_SECONDS) * 100}%` }} />
            </div>
          </div>
          <Support />
        </div>
      )}

      {view === "approved" && data && (
        <div className={SIGNUP_BODY}>
          <p className="rounded-2xl border border-[oklch(0.72_0.14_160/0.35)] bg-[oklch(0.72_0.14_160/0.1)] px-4 py-4 text-center text-sm text-slate-100">
            {data.gym_name} is open. Sign in as <b className="text-white">{data.manager_username}</b>.
          </p>
          <Link href="/" className={SIGNUP_PRIMARY}>
            Go to sign in
          </Link>
        </div>
      )}

      {view === "rejected" && data && <Resubmit data={data} onSent={(r) => { setData(r); setLeft(POLL_SECONDS); }} />}
    </AuthShell>
  );
}

function Resubmit({ data, onSent }: { data: GymSignupStatus; onSent: (r: GymSignupStatus) => void }) {
  const [pay, setPay] = React.useState<PaymentValues>({ method: data.method, reference: "" });
  const [errors, setErrors] = React.useState<Record<string, string | undefined>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (pay.reference.trim().length < 4) found.reference = "Enter the transaction reference.";
    setErrors(found);
    setError(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const r = await api<GymSignupStatus>(`/public/gym-signups/${data.token}/payment/`, {
        method: "POST",
        auth: false,
        body: { method: pay.method, reference: pay.reference.trim() },
      });
      toast.success("Sent again for approval.");
      onSent(r);
    } catch (err) {
      if (err instanceof ApiError && err.errors) setErrors({ reference: err.field("reference") });
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={send} noValidate className={cn(SIGNUP_BODY, "gap-3.5")}>
      <div role="status" className="rounded-xl border-l-4 border-red-400 bg-red-500/10 px-3.5 py-2">
        <p className="text-sm font-semibold text-red-100">{data.decision_note || "The payment could not be confirmed."}</p>
        <p className="truncate text-[11px] text-slate-300">
          Reference sent before: {data.reference}
        </p>
      </div>
      <PaymentFields value={pay} onChange={setPay} setupFee={Number(data.setup_fee)} yearlyFee={Number(data.yearly_fee)} errors={errors} />
      {error && !errors.reference ? <AuthError>{error}</AuthError> : null}
      <button type="submit" disabled={busy} className={SIGNUP_PRIMARY}>
        {busy ? <Spin /> : null}
        {busy ? "Sending…" : "Send payment again"}
      </button>
    </form>
  );
}
