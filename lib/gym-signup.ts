// Public gym self-registration: shared by the sign-up steps and the waiting page.

/** Apex Solution receiving account and support lines (the same ones hotcol-user shows). */
export const APEX_CBE_ACCOUNT = process.env.NEXT_PUBLIC_APEX_CBE_ACCOUNT || "1000418779358";
export const APEX_WHATSAPP = [
  { label: "+251935000642", wa: "251935000642" },
  { label: "+251930272975", wa: "251930272975" },
];

export type PayMethod = "telebirr" | "cbe" | "other";
export const PAY_METHODS: { key: PayMethod; label: string; short: string; refLabel: string; placeholder: string; hint: string }[] = [
  {
    key: "telebirr",
    label: "Telebirr",
    short: "Mobile money",
    refLabel: "Telebirr transaction number",
    placeholder: "e.g. CGK8X2… from your receipt",
    hint: "Send from Telebirr to the CBE account above.",
  },
  {
    key: "cbe",
    label: "CBE",
    short: "Commercial Bank of Ethiopia",
    refLabel: "CBE transaction ID",
    placeholder: "e.g. FT25234… from your slip or app",
    hint: "Deposit or transfer to the CBE account above.",
  },
  {
    key: "other",
    label: "Others",
    short: "Another bank or channel",
    refLabel: "Reference number",
    placeholder: "Reference on your receipt",
    hint: "Any other transfer to the CBE account above.",
  },
];

export const GYM_MODULES: { key: string; label: string; description: string; required?: boolean }[] = [
  { key: "memberships", label: "Memberships", description: "Members and plans. Always on.", required: true },
  { key: "access_control", label: "Access control", description: "Door, fingerprint and face." },
  { key: "classes", label: "Events & classes", description: "Timetable and bookings." },
  { key: "payments", label: "Payments", description: "Requests, walk-ins, cash." },
  { key: "inventory", label: "Inventory", description: "Products and stock." },
  { key: "hr", label: "HR", description: "Staff records and payroll." },
  { key: "marketing", label: "Marketing", description: "Announcements and campaigns." },
  { key: "equipment", label: "Equipment", description: "Register and maintenance." },
];

export type Quote = { setup_fee: string; yearly_fee: string; total_due: string; max_members: number };

export type GymSignupStatus = {
  token: string;
  status: "pending" | "approved" | "rejected";
  gym_name: string;
  branch_name: string;
  is_main: boolean;
  tin: string;
  modules: string[];
  member_limit: number;
  manager_username: string;
  setup_fee: string;
  yearly_fee: string;
  method: PayMethod;
  reference: string;
  submitted_at: string;
  decision_note: string;
};

const KEY = "gu_gym_signup";
export const signupToken = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(KEY)),
  set: (t: string) => localStorage.setItem(KEY, t),
  clear: () => localStorage.removeItem(KEY),
};
