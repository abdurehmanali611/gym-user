"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AUTH_FIELD, AUTH_FORM, AUTH_LABEL_COOL, AUTH_LABEL_WARM, AUTH_LINK, AUTH_PANEL, AuthError, AuthShell, AuthSubmit } from "@/components/app/auth-shell";
import { useAuth } from "@/lib/auth";
import { ApiError, blockedNotice, errMsg } from "@/lib/api";
import { APEX_WHATSAPP } from "@/lib/gym-signup";
import { renewalToken } from "@/lib/renewal";
import { cn } from "@/lib/utils";

/** Sign-in, served at the site root. */
export default function LoginPage() {
  const { user, loading: authLoading, login } = useAuth();
  const router = useRouter();
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [blocked, setBlocked] = React.useState<string | null>(null);

  // A session that was ended because the branch got locked or suspended arrives here with the reason.
  React.useEffect(() => {
    const message = blockedNotice.get();
    if (!message || authLoading) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read from the browser after mount
    setBlocked(message);
    blockedNotice.clear();
  }, [authLoading]);

  React.useEffect(() => {
    if (!authLoading && user) router.replace("/dashboard");
  }, [authLoading, user, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBlocked(null);
    setLoading(true);
    try {
      await login(username.trim(), password);
      toast.success("Welcome back");
      router.replace("/dashboard");
    } catch (err) {
      // The manager of a branch locked for non-payment goes on to pay; no session is opened.
      if (err instanceof ApiError && err.code === "renewal_required") {
        renewalToken.set(String(err.data?.renewal_token ?? ""));
        setPassword("");
        router.push("/renew");
        return;
      }
      if (err instanceof ApiError && err.code === "access_blocked") {
        // Stays on screen: nothing to retry and nowhere else to go.
        setBlocked(err.message);
        blockedNotice.clear();
        setPassword("");
        return;
      }
      const msg = err instanceof ApiError && err.status === 401 ? "Wrong username or password." : errMsg(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  // A locked or suspended branch gets the reason and nothing else: no form to retry, nowhere to go.
  if (blocked) {
    return (
      <AuthShell
        eyebrow="Access blocked"
        title="Sign-in blocked"
        description="This account cannot be used until Apex Solution reopens the branch."
        footer={
          <>
            <span className="text-slate-100">WhatsApp Apex:</span>
            {APEX_WHATSAPP.map((w) => (
              <a key={w.wa} href={`https://wa.me/${w.wa}`} target="_blank" rel="noopener noreferrer" className={AUTH_LINK}>
                {w.label}
              </a>
            ))}
          </>
        }
      >
        <div className={AUTH_FORM}>
          <div role="alert" className="flex flex-col items-center gap-3 rounded-3xl border border-red-400/35 bg-red-500/10 px-5 py-5 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-red-500/20 text-red-300 ring-1 ring-red-400/40">
              <Lock className="size-6" />
            </span>
            <p className="text-pretty text-[15px] font-semibold leading-relaxed text-red-100">{blocked}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setBlocked(null);
              setUsername("");
              setPassword("");
            }}
            className="h-11 cursor-pointer rounded-full border border-white/18 text-sm font-bold text-slate-100 outline-none transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/50"
          >
            Sign in with a different account
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Welcome back"
      description="Sign in with your branch username and password to reach your front desk."
      footer={
        <>
          <span className="text-slate-100">Own a gym and new to AuraFit?</span>
          <Link href="/signup" className={AUTH_LINK}>
            Register your gym
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className={AUTH_FORM}>
        <div className={cn("aura-panel-warm", AUTH_PANEL)}>
          <Label htmlFor="username" className={AUTH_LABEL_WARM}>
            Username
          </Label>
          <Input
            id="username"
            className={AUTH_FIELD}
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setError(null);
            }}
            autoComplete="username"
            placeholder="Enter your username"
            required
            autoFocus
          />
        </div>

        <div className={cn("aura-panel-cool", AUTH_PANEL)}>
          <Label htmlFor="password" className={AUTH_LABEL_COOL}>
            Password
          </Label>
          <Input
            id="password"
            type="password"
            className={AUTH_FIELD}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
          />
        </div>

        {error ? <AuthError>{error}</AuthError> : null}

        <AuthSubmit busy={loading} busyLabel="Signing in…">
          Sign in
        </AuthSubmit>
      </form>
    </AuthShell>
  );
}
