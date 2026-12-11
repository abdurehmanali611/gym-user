"use client";

import { NoAccess, PageHeader } from "@/components/app/ui-bits";
import { SupportChat } from "@/components/app/support-chat";
import { useAuth } from "@/lib/auth";

export default function SupportPage() {
  const { user, can } = useAuth();
  if (user?.role !== "manager" || !can("support")) return <NoAccess />;
  return (
    <>
      <PageHeader title="Support chat" description="Billing, setup, bugs and ideas: one conversation with the Apex Solution team." />
      <div className="gym-surface h-[calc(100dvh-18.5rem)] min-h-[22rem] overflow-hidden">
        <SupportChat />
      </div>
    </>
  );
}
