"use client";

import * as React from "react";
import { Eye, Landmark, Plus, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClassTile } from "@/components/app/classes/tiles";
import { BankSettings } from "@/components/app/settings/banks";
import { StaffSettings } from "@/components/app/settings/staff";
import type { View } from "@/components/app/section-kit";
import { Divider, NoAccess } from "@/components/app/ui-bits";
import { useAll, useFetch } from "@/hooks/use-fetch";
import { useAuth } from "@/lib/auth";
import type { BankAccount, Branch, CustomRole, Staff } from "@/lib/types";
import { cn } from "@/lib/utils";

// Green and the blue of the Settings menu button.
const GREEN = "var(--primary)";
const MENU = "var(--page, #60a5fa)";

const VIEWS: (View & { add: string; module: string })[] = [
  { key: "staff", label: "Staff", hint: "Accounts", icon: UserCog, color: GREEN, module: "staff", add: "Add staff" },
  { key: "banks", label: "Bank accounts", hint: "For payments", icon: Landmark, color: MENU, module: "bank_accounts", add: "Add account" },
];

export default function SettingsPage() {
  const { can } = useAuth();
  return can("settings") && VIEWS.some((v) => can(v.module)) ? <Settings /> : <NoAccess />;
}

function Settings() {
  const { can } = useAuth();
  const [picked, setPicked] = React.useState("staff");
  const [staffEdit, setStaffEdit] = React.useState<Staff | "new" | null>(null);
  const [bankEdit, setBankEdit] = React.useState<BankAccount | "new" | null>(null);

  const branch = useFetch<Branch>("/branch/");
  const staff = useAll<Staff>(can("staff") ? "/staff/" : null);
  // Staff are Reception or Employee trainer. Roles made earlier still apply to the staff who hold them.
  const roles = useAll<CustomRole>(can("roles") ? "/roles/" : null);
  const banks = useAll<BankAccount>(can("bank_accounts") ? "/bank-accounts/" : null);

  const views = VIEWS.filter((v) => can(v.module));
  const view = views.find((v) => v.key === picked) ?? views[0];
  const counts: Record<string, number | undefined> = {
    staff: staff.data?.length,
    banks: banks.data?.length,
  };
  const add = { staff: () => setStaffEdit("new"), banks: () => setBankEdit("new") }[view.key];
  const canAdd = Boolean(add && can(view.module, "create"));

  const action = canAdd ? (
    <Button className="gym-press h-11 rounded-xl px-5 font-semibold shadow-[0_14px_28px_-14px_var(--primary)]" onClick={add}>
      <Plus /> {view.add}
    </Button>
  ) : (
    !can("settings", "edit") && (
      <span className="flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
        <Eye className="size-3.5" /> View only
      </span>
    )
  );

  return (
    <>
      <h1 className="sr-only">Settings</h1>
      <div className={cn("grid gap-3 sm:gap-4", views.length > 1 && "sm:grid-cols-2")}>
        {views.map((v) => (
          <ClassTile key={v.key} className="min-h-36" view={v} count={counts[v.key]} on={view.key === v.key} onPick={() => setPicked(v.key)} />
        ))}
      </div>

      <Divider />

      {view.key === "staff" ? (
        <StaffSettings view={{ ...view, color: GREEN }} action={action} list={staff} roles={roles.data ?? []} limit={branch.data?.staff_limit} editing={staffEdit} setEditing={setStaffEdit} />
      ) : (
        <BankSettings view={{ ...view, color: GREEN }} action={action} list={banks} editing={bankEdit} setEditing={setBankEdit} />
      )}
    </>
  );
}
