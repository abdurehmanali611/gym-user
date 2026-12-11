/** Who may sign in to this web app. Employee trainers use the trainer mobile app instead. */
export const STAFF_ROLES: string[] = ["manager", "receptionist"];

export type User = {
  id: number;
  username: string;
  name: string;
  phone: string;
  role: string;
  custom_role: string | null;
  must_change_password: boolean;
  owner_group_id: number | null;
  tenant: { id: number; name: string; tin: string; status: string; gym_name?: string; logo_url?: string } | null;
  permissions: Record<string, string[]>;
};

export type Cycle = "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
export const CYCLES: Cycle[] = ["daily", "weekly", "monthly", "quarterly", "yearly"];
export type Method = "cash" | "telebirr" | "cbe";

/** A plan with `walkin_hours` is a walk-in pass of that many hours; otherwise it is a membership plan. */
export type Plan = { id: number; name: string; cycle: Cycle; price: string; description: string; is_active: boolean; walkin_hours: number | null };

export const WALKIN_HOURS = [3, 4, 8, 24] as const;

export type Member = {
  id: number;
  full_name: string;
  phone: string;
  gender: string;
  birth_date: string | null;
  photo_url: string;
  status: "active" | "frozen" | "inactive";
  plan: number | null;
  plan_name: string | null;
  joined_on: string;
  machine_id: number;
  biometric_consent: boolean;
  notes: string;
  has_login: boolean;
  assigned_trainer?: number | null;
  assigned_trainer_name?: string | null;
  created_at: string;
};

export type PaymentRequest = {
  id: number;
  subject_type: "member" | "freelancer";
  subject_name: string;
  member: number | null;
  member_name: string | null;
  member_phone: string | null;
  freelancer: number | null;
  freelancer_name: string | null;
  period_start: string | null;
  period_end: string | null;
  due_date: string | null;
  amount_due: string;
  expected_amount: string | null;
  customized_amount: boolean;
  status: "due" | "submitted" | "approved" | "rejected";
  method: string;
  reference: string;
  rejected_reference: string;
  submitted_at: string | null;
  decided_by_name: string | null;
  decided_at: string | null;
  decision_note: string;
  created_at: string;
};

export type PaymentStatus = {
  status: Record<string, unknown> & { blocked?: boolean; required?: boolean };
  request_id: number | null;
};

export type Period = { id?: number; start_date: string; end_date: string; amount: string; is_trial: boolean };
export type Instruction = {
  id: number;
  member: number;
  member_name: string;
  billing_cycle: Cycle;
  amount: string;
  is_prepayment: boolean;
  start_ask_days: number;
  grace_days: number;
  is_active: boolean;
  periods: Period[];
};

export type WalkIn = {
  id: number;
  full_name: string;
  phone: string;
  amount: string;
  method: Method;
  reference: string;
  valid_from: string;
  valid_until: string;
  seconds_left: number;
  approved_by_name: string | null;
  note: string;
  plan: number | null;
  plan_name: string;
  hours: number;
};

export type Freelancer = {
  id: number;
  trainer_ref: string | null;
  full_name: string;
  phone: string;
  link_status: "pending" | "active" | "removed";
  status: string;
  joined_on: string | null;
  machine_id: number | null;
  biometric_consent: boolean;
  instruction: {
    billing_cycle: Cycle;
    amount: string;
    is_prepayment: boolean;
    start_ask_days: number;
    grace_days: number;
    is_active: boolean;
  } | null;
  client_count: number;
  created_at: string;
};

export type FreelanceClient = {
  id: number;
  trainer: number;
  trainer_name: string;
  source_ref: string;
  full_name: string;
  status: string;
  machine_id: number | null;
  allowed: boolean | null;
};

export type DoorDevice = {
  id: number;
  name: string;
  serial: string;
  vendor: string;
  is_active: boolean;
  last_seen_at: string | null;
  last_sync_at: string | null;
  token?: string;
};
export type DoorIdentity = {
  id: number;
  machine_id: number;
  person_type: string;
  display_name: string;
  allowed: boolean;
  allowed_until: string | null;
  reason: string;
  changed_at: string;
};
export type DoorEvent = {
  id: number;
  machine_id: number;
  person_type: string;
  display_name: string;
  result: string;
  reason: string;
  occurred_at: string;
};

export type Staff = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  phone: string;
  role: string;
  custom_role: number | null;
  custom_role_name: string | null;
  is_active: boolean;
  date_joined: string;
} & StaffProfile;
export type StaffProfile = {
  email?: string;
  gender?: "" | "male" | "female";
  specialty?: string;
  years_experience?: number | null;
  photo_url?: string;
  /** Addresses of certificate images. */
  certifications?: string[];
  /** Agreed to a fingerprint or face on the door device. */
  biometric_consent?: boolean;
  /** Their ID on that device; given once they consent. */
  machine_id?: number | null;
};
export type CustomRole = { id: number; name: string; base_role: string; granted: string[] };
export type BankAccount = {
  id: number;
  bank: "cbe" | "telebirr";
  /** Who is shown this account when they pay. */
  audience: "everyone" | "members" | "freelancers";
  account_name: string;
  account_number: string;
  is_active: boolean;
};

export type Invoice = {
  id: number;
  tenant: number;
  tenant_name: string;
  tenant_tin: string;
  kind: "setup" | "yearly";
  amount: string;
  period_start: string | null;
  period_end: string | null;
  due_date: string | null;
  status: "due" | "submitted" | "paid" | "overdue";
  paid_at: string | null;
};
export type ApexPayment = {
  id: number;
  method: string;
  reference: string;
  total_amount: string;
  status: string;
  paid_by_name: string | null;
  decision_note: string;
  decided_at: string | null;
  created_at: string;
  lines: { invoice: number; tenant_name: string; kind: string; amount: string }[];
};

export type AuditRow = {
  id: number;
  tenant: number | null;
  actor_name: string;
  action: string;
  entity: string;
  entity_id: string | number | null;
  detail: unknown;
  created_at: string;
};

export type Summary = {
  tenant: { id: number; name: string; tin: string; status: string };
  range: { from: string; to: string };
  revenue: {
    total: string;
    members: string;
    freelancers: string;
    walk_ins: string;
    by_method: Record<string, string>;
  };
  members: { total: number; new: number; by_status: Record<string, number>; freelancers_active: number };
  attendance: {
    allowed: number;
    denied: number;
    by_day: { date: string; allowed: number; denied: number }[];
    peak_hours: { hour: number; count: number }[];
  };
  dues: { open_requests: number; open_amount: string };
  expiring_soon: number;
};

/* ---------- Phase 2 ---------- */

export const EXPENSE_CATEGORIES = ["rent", "utilities", "salary", "equipment", "supplies", "maintenance", "marketing", "other"] as const;
export type Expense = {
  id: number;
  category: (typeof EXPENSE_CATEGORIES)[number];
  amount: string;
  note: string;
  spent_on: string;
  recorded_by_name?: string | null;
};
export const SHIFTS = ["morning", "afternoon", "evening", "full_day"] as const;
export type Closing = {
  id: number;
  date: string;
  shift: (typeof SHIFTS)[number];
  opening: string;
  cash_in: string;
  expenses: string;
  expected: string;
  counted: string;
  difference: string;
  note: string;
  locked: boolean;
  closed_by_name?: string | null;
};
export type Cashbook = {
  date: string;
  scope: "branch" | "own_shift";
  cash_in: { payments: string; walk_ins: string; total: string; payment_count: number; walk_in_count: number };
  expenses: string;
  net_cash: string;
  non_cash: { telebirr: string; cbe: string };
  closings: Closing[];
  locked: boolean;
};

export type ClassTemplate = {
  id: number;
  name: string;
  description: string;
  trainer: number | null;
  /** Everyone leading it, `trainer` first. `trainer_name` names them all. */
  trainers: number[];
  trainer_name?: string | null;
  /** The first of `weekdays` (0 = Monday). */
  weekday: number;
  weekdays?: number[];
  /** It runs for `weeks` weeks counted from `starts_on`; both are empty on older templates. */
  starts_on?: string | null;
  weeks?: number | null;
  /** No end date: sessions keep being added week after week. */
  ongoing?: boolean;
  start_time: string;
  duration_minutes: number;
  capacity: number;
  room: string;
  cancel_cutoff_minutes: number;
  is_active: boolean;
};
export type ClassSession = {
  id: number;
  /** The weekly template that made it; null for a class added on its own. */
  template: number | null;
  name: string;
  description: string;
  trainer: number | null;
  /** Everyone leading it, `trainer` first. `trainer_name` names them all. */
  trainers: number[];
  trainer_name: string | null;
  starts_at: string;
  ends_at: string;
  capacity: number;
  room: string;
  cancel_cutoff_minutes: number;
  status: "scheduled" | "cancelled";
  booked_count: number;
  waitlist_count: number;
  seats_left: number;
  /** For a class held daily between two dates: those dates and how many days it has. Null for a single class. */
  run: { from: string; to: string; days: number } | null;
};
/** The 409 answer when a trainer would be in two classes at once. */
export type TrainerClash = {
  conflicts: { id: number; name: string; room: string; starts_at: string; ends_at: string; booked_count: number; trainers: string[] }[];
  /** Null when no time later that day is free on every date. */
  next_free: { starts_at: string; ends_at: string } | null;
};
export type ClassBooking = {
  id: number;
  session: number;
  member: number;
  member_name?: string;
  member_phone?: string;
  session_name?: string;
  status: "booked" | "waitlist" | "cancelled" | "attended" | "no_show";
  waitlist_position?: number | null;
  created_at: string;
};

export type Announcement = {
  id: number;
  title: string;
  body: string;
  audience: "member" | "staff" | "all";
  published_at: string;
  expires_at: string | null;
  updated_at?: string;
  is_expired?: boolean;
  created_by_name?: string | null;
};

export type Exercise = { name: string; sets?: number | null; reps?: string | number | null; rest_seconds?: number | null; note?: string };
export type WorkoutDay = { day?: string; name: string; exercises: Exercise[] };
export type WorkoutPlan = { id: number; member: number; member_name?: string; trainer?: number | null; title: string; notes: string; days: WorkoutDay[]; is_active: boolean; created_at?: string };
export type Progress = {
  id: number;
  member: number;
  date: string;
  weight: string | null;
  body_fat: string | null;
  measurements: Record<string, number> | null;
  note: string;
};
export type TrainerOption = { id: number; name: string; phone: string; clients: number; joined_on?: string } & StaffProfile;

export type AppNotification = {
  id: number;
  kind: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
};

export type Branch = {
  id: number;
  name: string;
  city: string;
  address: string;
  phone: string;
  logo_url: string;
  tin: string;
  status: string;
  modules: string[];
  member_limit: number | null;
  staff_limit: number | null;
};

export type SupportThread = {
  id: number;
  subject: string;
  status: "open" | "closed";
  opened_by_name: string;
  unread: number;
  last_message: { side: "tenant" | "apex"; body: string; created_at: string } | null;
  last_message_at: string | null;
};
export type SupportMessage = { id: number; side: "tenant" | "apex"; sender_name: string; body: string; images?: string[]; created_at: string };
export type FeedbackItem = {
  id: number;
  kind: "feedback" | "bug" | "idea";
  body: string;
  status: string;
  admin_note: string;
  created_at: string;
};

/* ---------- Detailed reports ---------- */
export type ReportKpi = { label: string; value: number | string; kind: "number" | "money" | "percent" | "text"; sub: string };
export type ReportChart = {
  title: string;
  type: "area" | "bar" | "hbar" | "donut";
  unit: "count" | "money";
  wide: boolean;
  stacked: boolean;
  note: string;
  series: { key: string; label: string }[];
  data: Record<string, string | number>[];
};
export type ReportColumn = { key: string; label: string; kind: "text" | "number" | "money" | "date" | "datetime" | "status" | "percent" };
export type ReportRow = Record<string, string | number | null>;
export type ReportTableData = { title: string; note: string; columns: ReportColumn[]; rows: ReportRow[]; total: number };
export type SectionReport = { section: string; range: { from: string; to: string }; kpis: ReportKpi[]; charts: ReportChart[]; tables: ReportTableData[] };
