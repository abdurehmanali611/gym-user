"use client";

import { ManagerRemarks } from "@/components/app/remarks/manager";
import { ReceptionRemarks } from "@/components/app/remarks/reception";
import { NoAccess } from "@/components/app/ui-bits";
import { useAuth } from "@/lib/auth";

export default function RemarksPage() {
  const { can } = useAuth();
  if (!can("remarks")) return <NoAccess />;
  // The reception records; the manager only reads.
  return can("remarks", "edit") ? <ReceptionRemarks /> : <ManagerRemarks />;
}
