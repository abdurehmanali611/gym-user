"use client";

import * as React from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, errMsg } from "@/lib/api";

export type Credentials = { username: string; temporary_password: string };

/** Issues a member login. The temporary password is shown once, here. */
export function useIssueCredentials(memberId: number, onIssued?: () => void) {
  const [creds, setCreds] = React.useState<Credentials | null>(null);
  const [busy, setBusy] = React.useState(false);
  async function issue() {
    setBusy(true);
    try {
      const c = await api<Credentials>(`/members/${memberId}/issue-credentials/`, { method: "POST", body: {} });
      setCreds(c);
      onIssued?.();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  const dialog = <CredentialsDialog creds={creds} onClose={() => setCreds(null)} />;
  return { issue, busy, dialog };
}

/** Gives a member who forgot their password a new temporary one, shown once. */
export function useResetPassword(memberId: number) {
  const [creds, setCreds] = React.useState<Credentials | null>(null);
  const [busy, setBusy] = React.useState(false);
  async function reset() {
    setBusy(true);
    try {
      setCreds(await api<Credentials>(`/members/${memberId}/reset-password/`, { method: "POST", body: {} }));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  const dialog = <CredentialsDialog creds={creds} onClose={() => setCreds(null)} title="Password reset" description="Give the member this new password now. It is shown only once, the old one no longer works, and they will be asked to change it at next sign in." />;
  return { reset, busy, dialog };
}

export function CredentialsDialog({ creds, onClose, title = "Member login created", description = "Give these to the member now. The password is shown only once; they can change it whenever they like." }: { creds: Credentials | null; onClose: () => void; title?: string; description?: string }) {
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast.success("Copied"));
  return (
    <Dialog open={Boolean(creds)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {creds && (
          <div className="space-y-3">
            {(
              [
                ["Username", creds.username],
                ["Password", creds.temporary_password],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-2 rounded-md border bg-background p-3">
                <div>
                  <p className="text-xs text-muted-foreground">{k}</p>
                  <p className="font-mono text-lg">{v}</p>
                </div>
                <Button variant="outline" size="icon" aria-label={`Copy ${k}`} onClick={() => copy(v)}>
                  <Copy />
                </Button>
              </div>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button onClick={onClose}>I have noted it</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
