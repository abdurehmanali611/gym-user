"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Wallet } from "lucide-react";
import { AUTH_BUTTON, AUTH_LINK, AuthError, AuthShell } from "@/components/app/auth-shell";
import { RenewalForm } from "@/components/app/renewal-form";
import { Dots, LoadingText, Orbit } from "@/components/app/loaders";
import { api, errMsg } from "@/lib/api";
import { APEX_WHATSAPP } from "@/lib/gym-signup";
import { feeName, renewalToken, type RenewalState, type Transfer } from "@/lib/renewal";

/** Where a manager lands when sign-in is refused because a fee was not paid in time. */
export default function RenewPage() {
  const router = useRouter();
  const [state, setState] = React.useState<RenewalState | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const token = renewalToken.get();
    if (!token) return router.replace("/");
    try {
      setState(await api<RenewalState>("/public/renewal/", { method: "POST", body: { token }, auth: false }));
      setError(null);
    } catch (e) {
      setError(errMsg(e));
    }
  }, [router]);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetched with the token kept in the browser
    load();
    const t = setInterval(load, 30000); // notices the approval
    return () => clearInterval(t);
  }, [load]);

  async function send(t: Transfer) {
    setState(await api<RenewalState>("/public/renewal/pay/", { method: "POST", body: { ...t, token: renewalToken.get() }, auth: false }));
    toast.success("Sent. Apex Solution will check and approve it.");
  }

  const leave = () => {
    renewalToken.clear();
    router.replace("/");
  };
  const open = state && !state.locked;
  const fee = state?.items.length ? feeName(state) : "fee";

  return (
    <AuthShell
      wide
      eyebrow={open ? "Branch reopened" : state?.trial ? "Free trial ended" : "Branch locked"}
      title={open ? "You can sign in again" : `Pay the ${fee}`}
      description={
        open
          ? `${state.tenant_name} is active.`
          : `${state?.tenant_name ?? "Your branch"} is locked until the ${fee} ${fee.endsWith("s") ? "are" : "is"} paid and approved. Nobody in the branch can sign in before then.`
      }
      footer={
        <>
          <button type="button" onClick={leave} className={AUTH_LINK + " cursor-pointer"}>
            Back to sign in
          </button>
          <span aria-hidden className="text-white/30">·</span>
          <span className="text-white/70">WhatsApp Apex:</span>
          {APEX_WHATSAPP.map((w) => (
            <a key={w.wa} href={`https://wa.me/${w.wa}`} target="_blank" rel="noopener noreferrer" className={AUTH_LINK}>
              {w.label}
            </a>
          ))}
        </>
      }
    >
      <div className="px-6 py-5 max-sm:px-4">
        {error ? (
          <div className="space-y-4">
            <AuthError>{error}</AuthError>
            <button type="button" onClick={leave} className={AUTH_BUTTON}>
              Sign in again
            </button>
          </div>
        ) : !state ? (
          <div role="status" className="flex flex-col items-center gap-3 py-8">
            <Orbit>
              <Wallet className="size-6" />
            </Orbit>
            <LoadingText className="text-sm">Working out what is owed…</LoadingText>
            <Dots />
          </div>
        ) : open ? (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <span className="grid size-16 place-items-center rounded-3xl bg-success/20 text-success ring-1 ring-success/40">
              <CheckCircle2 className="size-8" />
            </span>
            <p className="max-w-sm text-sm text-white/75">The payment was approved. Sign in with your usual username and password.</p>
            <button type="button" onClick={leave} className={AUTH_BUTTON + " max-w-xs"}>
              Go to sign in
            </button>
          </div>
        ) : (
          <RenewalForm state={state} onSubmit={send} />
        )}
      </div>
    </AuthShell>
  );
}
