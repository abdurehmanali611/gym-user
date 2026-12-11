"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";

/** Shown instead of any page while Apex has paused the branch (a billing hold). */
export function LockedScreen() {
  const { user } = useAuth();
  return (
    <div className="gym-surface gym-fade-in mx-auto mt-12 flex max-w-md flex-col items-center gap-4 p-8 text-center">
      <div className="rounded-2xl bg-alert/15 p-4 ring-1 ring-alert/30">
        <Lock className="size-8 text-alert" />
      </div>
      <h1 className="text-4xl font-semibold uppercase">Branch paused</h1>
      <p className="text-muted-foreground">
        {user?.tenant?.name ?? "This branch"} is on hold with Apex Solution. The door keeps running on its last synced list, but this
        app is paused.
      </p>
      {user?.role === "manager" ? (
        <Button asChild size="lg">
          <Link href="/help">Contact Apex Solution</Link>
        </Button>
      ) : (
        <p className="text-sm font-semibold">Ask your manager to contact Apex Solution.</p>
      )}
    </div>
  );
}
