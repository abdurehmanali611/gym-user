"use client";

import * as React from "react";
import { toast } from "sonner";
import { Clock3, CreditCard } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { countdown, RenewalForm } from "@/components/app/renewal-form";
import { TOOL } from "@/components/app/tool-style";
import { api } from "@/lib/api";
import { feeName, type RenewalState, type Transfer } from "@/lib/renewal";
import { cn } from "@/lib/utils";

/** In the manager's top bar from thirty days before a fee falls due (and through its grace days), or seven
 *  before a free trial ends; absent the rest of the year. */
export function RenewalButton() {
  const [state, setState] = React.useState<RenewalState | null>(null);
  const [open, setOpen] = React.useState(false);
  const load = React.useCallback(() => {
    api<RenewalState>("/apex/renewal/")
      .then(setState)
      .catch(() => {});
  }, []);
  React.useEffect(() => {
    load();
    const t = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [load]);

  if (!state?.show) return null;
  const waiting = Boolean(state.pending);
  const urgent = !waiting && (state.days_left ?? 0) <= 3;
  const fee = feeName(state);
  const label = waiting ? `Your ${fee}: waiting for approval` : `Pay the ${fee}: ${countdown(state).toLowerCase()}`;

  async function send(t: Transfer) {
    setState(await api<RenewalState>("/apex/renewal/", { method: "POST", body: t }));
    toast.success("Sent. Apex Solution will check and approve it.");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          load();
          setOpen(true);
        }}
        aria-label={label}
        title={label}
        className={cn(TOOL, waiting ? "bg-info/12 text-info ring-info/30 hover:bg-info/22" : urgent ? "bg-alert/18 text-alert ring-alert/50 hover:bg-alert/28" : "bg-money/18 text-money ring-money/50 hover:bg-money/28")}
      >
        {!waiting && <span aria-hidden className={cn("absolute inset-0 rounded-xl ring-2 motion-safe:animate-ping [animation-duration:2s]", urgent ? "ring-alert/45" : "ring-money/45")} />}
        <CreditCard />
        <span aria-hidden className={cn("absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-bold text-background ring-2 ring-background", waiting ? "bg-info" : urgent ? "bg-alert" : "bg-money")}>
          {waiting ? <Clock3 className="size-3!" /> : (state.days_left ?? 0) < 0 ? "!" : `${state.days_left ?? 0}d`}
        </span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl uppercase">{state.trial ? "Free trial ending" : fee === "setup fee" ? "Setup fee" : "Yearly subscription"}</DialogTitle>
            <DialogDescription>
              {state.tenant_name}: if the {fee} {fee.endsWith("s") ? "are" : "is"} not paid {state.trial ? "before the trial ends" : "by the end of the grace period"}, nobody in the branch can sign in.
            </DialogDescription>
          </DialogHeader>
          <RenewalForm state={state} onSubmit={send} />
        </DialogContent>
      </Dialog>
    </>
  );
}
