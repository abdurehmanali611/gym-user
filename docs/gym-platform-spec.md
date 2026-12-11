# Gym Platform Specification

Status: draft v1 for review. Source of truth for the four gym repos and the small changes to the trainer system.
Feature IDs (BE-01, GU-05, ...) match the progress tracker canvas.

---

## 1. Purpose and scope

A role-based, multi-tenant SaaS for gyms. Apex (the platform operator) creates and bills gym tenants. Each **branch is a standalone tenant** with its own billing, staff and data. Owners get cross-branch reporting. Members and freelance trainers are admitted by a fingerprint or face door device, driven by payment state.

The existing **trainer system** (`trainer`, `trainer-client`, `trainer-admin`) stays a separate product with its own backends. A link API connects the two. Nothing is merged.

Out of scope for v1: temporary biometric enrollment for walk-ins, remote door open, Ethiopian calendar, Amharic, native staff app, product store, diet plans, wearables.

## 2. Systems and repos

| Repo | Type | Audience | Role |
|---|---|---|---|
| `gym-user` (web) | Next.js (shadcn) | Gym staff: receptionist, manager, employee trainer, accountant | Daily operations, role-based |
| `gym-user/BackEnd` | Django + DRF | All four gym apps | One shared multi-product backend |
| `gym-admin` | Next.js, copy of `volosync-admin` | Apex staff only | Tenants, pricing, yearly payment approval, lock/unlock |
| `gym-owner` | Expo, copy of `volosync-owner` | Owners | Reports, branches, yearly payment portal |
| `gym-client` | Expo | Gym members | Membership, payment requests, bookings, workouts |
| `door-bridge` (new, small) | Python service, runs at each gym | Door devices | Syncs allow-list to the device, ships door events back |
| `trainer`, `trainer-client`, `trainer-admin` | Existing | Freelance trainers and their clients | Separate system, link API only |

Reference patterns reused: Volosync tenant model, create-tenant sheet, branch requests, yearly payments, sales agents, audit; trainer `payment_engine` (trial / discount / cycle / deadline rules).

## 3. Glossary

- **Tenant**: one billing and data-isolation unit. One branch = one tenant = one TIN.
- **Owner group**: the set of branch tenants one owner controls. Used only for reporting and joint payment.
- **TIN**: unique 10-digit tax number per branch tenant.
- **Machine ID**: integer a person is enrolled under on a door device. Unique per branch.
- **Payment instruction**: the agreed cycle and amount for a person (member or freelancer).
- **Payment request**: one due payment derived from an instruction. Approved by the receptionist (gym side) or gym-admin (apex side).
- **Apex yearly**: the yearly subscription a branch pays apex. Freelance trainers also pay apex yearly through the trainer system.
- **Walk-in**: a daily payer admitted manually by the receptionist, valid 24 hours.

## 4. Tenancy and roles

### 4.1 Tenancy rules
- Every business row carries `tenant_id`. Queries are filtered by the authenticated user's tenant, enforced in a base queryset and covered by tests.
- A branch is created through a **branch request** (owner app) and approved in gym-admin. Approval creates a new tenant with `parent_owner_group` set.
- A manager belongs to exactly one branch. The owner is linked to every branch in the group.
- Members have a **home branch** only. No cross-branch access.
- Staff in two branches need two accounts, or an explicit staff-tenant assignment (not in v1).

### 4.2 Roles

| Role | Scope | Notes |
|---|---|---|
| Apex admin | Platform | gym-admin only |
| Sales agent | Platform | Commission on tenants they bring |
| Owner | All branches in group | Reports, branch requests, apex payments, owner audit |
| Manager | One branch | Merged branch admin. Settings, staff, roles, bank accounts, apex payment for the branch. Cannot approve member or freelancer payments |
| Receptionist | One branch | Registers people, assigns machine IDs, approves payment requests, walk-ins |
| Employee trainer | One branch | Own portal in gym-user. No trainer-system account by default |
| Accountant | One branch | Payments, expenses, closing (read mostly) |
| Member | Home branch | gym-client |
| Freelance trainer | Trainer system | Linked to one or more branches |
| Freelancer client | Trainer system | Has door access only; no gym account |

### 4.3 Permissions
Module x action (`view`, `create`, `edit`, `delete`, `approve`) attached to roles. Default templates ship with each tenant; the manager can customize within the tenant. Modules not subscribed by the tenant are hidden and return 403.

**Only the receptionist can approve payment requests.** Managers and owners can view them.

## 5. Data model (shared backend)

Keys are indicative. All tables include `id`, `created_at`, `updated_at`; tenant-scoped tables include `tenant_id`.

### 5.1 Platform
- `Tenant`: name, `tin` (unique), status (`active|pending|suspended|locked`), owner_group_id, modules (JSON), limits (members, staff), city, address, logo.
- `OwnerGroup`: owner user, billing contact.
- `BranchRequest`: owner_group, proposed name/address, status, decided_by, decided_at.
- `User`: credentials, role, tenant (nullable for platform roles), phone, status.
- `Role`, `RolePermission`: per-tenant, module x action.
- `AuditLog`: actor, action, entity, before/after, ip, tenant.

### 5.2 Gym operations
- `Member`: tenant (home branch), name, phone, photo, status, `machine_id`, registered_by.
- `MembershipPlan`: tenant, name, cycle (`daily|weekly|monthly|quarterly|yearly`), price, rules.
- `PaymentInstruction`: subject (member or freelancer), cycle, amount, prepaid/post-paid, start_ask_days, discount/trial segments (see section 6.1).
- `PaymentRequest`: tenant, subject, period, amount_due, method (`cash|telebirr|cbe`), reference (**globally unique when present**), status (`due|submitted|approved|rejected|expired`), customized_discount flag, approved_by (receptionist), approved_at.
- `BankAccount`: tenant, bank (`CBE|Telebirr`), account name, number, active. Entered by the manager.
- `WalkIn`: tenant, name, phone, amount, method, reference, approved_by, `valid_from`, `valid_until` (= approval + 24h), status.
- `FreelanceTrainer` (gym side): tenant, trainer_system_id, display name, phone, link status (`pending|active|removed`), `machine_id`, instruction_id.
- `FreelanceClient` (gym side mirror): tenant, trainer, name, `machine_id`, source_ref (trainer-system client id). Door access mirror only.
- `Class`, `ClassSession`, `Booking`: timetable, capacity, waitlist (phase 2).
- `WorkoutPlan`, `ProgressEntry`: employee trainer to member (phase 2).

### 5.3 Door
- `DoorDevice`: tenant, serial, vendor, last_sync, status.
- `DoorIdentity`: tenant, `machine_id`, person_type (`member|freelance_trainer|freelance_client`), person_ref, `allowed` (derived), `allowed_until`.
- `DoorEvent`: device, machine_id, result (`allow|deny|unknown`), reason, timestamp.

### 5.4 Apex billing
- `ApexInvoice`: tenant (one branch), kind (`setup|yearly`), amount, period, due_date, status (`due|submitted|paid|overdue`).
- `ApexPayment`: payer (owner or manager), method, reference (globally unique), total_amount, status, approved_by (apex).
- `ApexPaymentLine`: payment_id, invoice_id, amount. Sum of lines must equal `total_amount` and each line equals its invoice amount.

## 6. Payments

### 6.1 Member and freelancer payment engine
Port the trainer `payment_engine` and extend it with **daily** and **weekly** cycles. Kept rules: trial, discount (non-trial amount greater than 0), paid, illustrative; segments on a calendar; deadline day (post-paid: last day of the segment, prepaid: last day of the previous segment); `start_ask_days` window; deactivated subject never asked or blocked. Gregorian calendar only.

Engine stays a pure module with its own unit tests so it can be shared or copied. The trainer repos already hold two byte-identical copies; the gym backend becomes a third. Plan: extract to a small package when the third copy lands.

### 6.2 Receptionist approval (gym side)
1. Request becomes visible to the subject (gym-client or trainer app billing) with the branch bank details.
2. Subject pays by Telebirr or CBE and submits a **reference number**, or pays cash at the desk.
3. Receptionist sees the request, the **fixed instruction amount**, and a visible marker if the discount was customized. She approves or rejects.
4. Reference numbers are globally unique across the system; duplicates are rejected.
5. Approval updates the `DoorIdentity.allowed` state and writes an audit row.
6. Managers and owners can see all requests; they cannot approve.

### 6.3 Freelance trainer to gym
- Agreement is with apex, not the gym. The gym only receives the space payment.
- Flat payment instruction, not per client.
- The gym receptionist registers the trainer and assigns an instruction. The request then appears on the trainer app billing screen and is approved by the receptionist like any member payment.

### 6.4 Apex yearly (gym to platform)
- Invoices are per branch. Setup fee is per branch.
- **Owner pays for one, several or all branches in one payment.** The transferred amount must equal the sum of the selected branches' invoice amounts. Anything else is rejected.
- **A manager can pay for their own branch**, always allowed. The owner sees every payment.
- When the owner pays a branch, that branch's invoice moves to paid and the manager's due case is resolved.
- Methods: Telebirr, CBE, cash. Reference is globally unique. Gym-admin approves.
- Freelance trainers pay apex through the trainer system using the `trainer-admin` pricing catalog (one module, one yearly fee, one setup fee). Nothing changes there.

### 6.5 Blocking matrix

| Event | Effect |
|---|---|
| Member unpaid to gym | Door denies. App still works |
| Freelancer unpaid to gym | Door denies the trainer and **their clients** |
| Freelancer unpaid to apex | Trainer and trainer-client **logins** blocked. **Door is not affected** |
| Branch unpaid to apex | Branch locked in software (gym-user, owner portal limited to billing). **Door keeps running on its last synced allow-list** |
| Deactivated person | Never asked, never blocked |

## 7. Door and attendance

*Implemented in `apps/door` (devices, identities, events, bridge API) and `door-bridge/` (the LAN service).*

### 7.1 Principles
- The device keeps biometric templates. The platform stores **only the machine ID**, never raw biometrics.
- Enrollment of fingerprint or face is done physically by the receptionist. Registering a person in the system only reserves the ID.
- Order of identity lookup is irrelevant if IDs are unique per branch.

### 7.2 Machine ID namespace
- Owned by the gym backend, per branch.
- Gym members: allocated by the backend when the receptionist registers them.
- Freelancers: allocated by the backend when the receptionist registers them.
- Freelancer clients: the trainer system requests an ID from the link API, never invents one.
- A person type is bound to the ID. A reserved high range is kept free for later temporary walk-in enrollment.

### 7.3 Allow / deny
The backend computes `allowed` per `DoorIdentity`:
- `member`: allowed if the current payment request is approved or within grace, and the member is active.
- `freelance_trainer`: allowed if their gym payment is approved.
- `freelance_client`: allowed if their trainer's gym payment is approved.
- Apex status of a freelancer is **not** an input.
- A locked branch freezes the sync; the door continues with its last allow-list.

### 7.4 Door bridge
- Small service at each gym on the same LAN as the device.
- Pulls the allow-list delta from the backend, writes it to the device, and pushes events back.
- Uses **device-side validity periods** (start and end per user) where supported, so expiry works offline.
- Falls back to the last synced list if the internet drops.
- Vendor adapter interface, so ZKTeco, Hikvision, Suprema and similar can be added one by one.
- **Hardware requirements** to list when choosing the device: per-user validity period, LAN push or poll API, local template storage, relay output, offline operation.

### 7.5 Walk-ins (v1: manual)
- The receptionist stands outside the door.
- Walk-ins are not enrolled. The receptionist takes payment, approves it, and admits the person.
- A `WalkIn` row is saved with a 24-hour validity from approval. The receptionist screen lists valid walk-ins with a countdown so re-entry the same day is easy.
- Revenue, daily counts and peak hours come from these rows.
- The data model treats a walk-in as a temporary access credential, so temporary enrollment can be added later without changing it. Per-branch setting `walkin_admission_mode` defaults to `manual`.

## 8. Link API (gym backend and trainer system)

Server to server only. HMAC-signed requests with a shared secret per direction, timestamps and idempotency keys. Both sides keep their own databases.

### 8.1 Gym backend exposes (as built)

All under `/api/link/`, HMAC-signed (see 8.4).

- `GET tenants/by-tin/{tin}/`: is this TIN one of our branches. Returns `found: false` for strangers.
- `GET tenants/{tin}/bank-accounts/`: the branch's active CBE and Telebirr accounts.
- `POST freelancers/claim/` `{tin, trainer_ref, full_name, phone}`: the trainer claims a branch. Creates a `pending` link for the receptionist, or activates a trainer the receptionist already registered (matched by phone).
- `GET freelancers/{trainer_ref}/payments/?tin=`: link status, the current payment state, recent requests (the open one is created if the engine says it is due) and the bank accounts.
- `POST freelancers/{trainer_ref}/payments/{request_id}/submit/` `{tin, method, reference}`: the trainer reports a transfer; the receptionist approves or rejects it.
- `PUT freelance-clients/{source_ref}/` `{tin, trainer_ref, full_name, status}`: create or update a trainer's client and allocate their machine ID from the branch namespace (once; IDs are never reused). Returns `409 not_linked` until the trainer is active at that branch.
- `DELETE freelance-clients/{source_ref}/?tin=`: deactivate the client (the door denies them).
- `GET events/?after=<id>&trainer_ref=`: pull events. `POST events/ack/` `{ids}` marks them delivered.

Change from the first draft: machine ID allocation is part of the client `PUT` instead of a separate `machine-ids` call, so a client and their ID can never get out of step.

### 8.2 Trainer system consumes and calls
- Calls the endpoints above.
- Receives events from the gym: request approved or rejected, link activated or removed.

### 8.3 Signing

Every request carries `X-Link-Timestamp` (unix seconds) and `X-Link-Signature`, the hex HMAC-SHA256 of `timestamp 
 METHOD 
 path?query 
 sha256(body)` keyed with `LINK_SHARED_SECRET`. Requests older than 5 minutes are rejected. With no secret configured the link API is off. Events are queued in an outbox and can be pulled (above) or pushed with `manage.py deliver_link_events` when `TRAINER_LINK_URL` is set.

### 8.4 Rules
- A gym entered in the trainer app is "linked" only when its TIN matches a tenant **and** the receptionist has registered the trainer. Until then it is `pending`, with no payment requests.
- Gyms not in our system are stored for display only. No payment tracking.
- Auto-generated TINs use a reserved prefix so they never collide with real tenant TINs.
- A freelancer can be linked to several gyms, each with its own instruction.

## 9. Trainer system changes

Minimal, per repo.

**`trainer`**
- Gym portal: CRUD of gyms, one marked **main**. If none is entered, the trainer's own name is the gym and a 10-digit TIN is generated. Deleting the main promotes another. Editing the main updates bank info and linked data.
- TIN link check against the gym backend, with pending and active states.
- Billing screen: shows gym payment requests from the link API, accepts a reference, shows the receptionist's decision.
- Client form: machine ID obtained through the link API, with sync status.
- Verify that an apex block still blocks logins but does not touch door allow state.

**`trainer-client`**
- Read-only "Gym access" card: gym name and machine ID.
- Verify the apex block message and behavior.

**`trainer-admin`**
- No change expected. The pricing catalog already drives the freelancer apex fee.

## 10. Theme

Dark-first, shared neutrals, one accent per app: client lime `#C6FF3D`, admin teal `#00E0B8`, owner amber `#FFB020`. Staff web (gym-user) follows the admin teal. Fonts: Barlow Condensed for display, Inter for body. English only, Gregorian dates.

## 11. Build order

1. **Backend foundation** (BE-01 to BE-06): tenants, roles, members, plans, payment engine, receptionist approval.
2. **gym-admin**: re-label console, create-tenant sheet, pricing, yearly approval.
3. **gym-user MVP**: registration, approval queue, walk-ins, manager screens, door IDs.
4. **Door** (BE-09 to BE-11): ID namespace, sync API, bridge with one vendor adapter.
5. **gym-client MVP**: status, payments, history.
6. **gym-owner**: overview, branches, yearly portal, reports.
7. **Link API and trainer changes**.
8. **Phase 2**: classes, workout plans, progress, announcements polish, expenses.

## 12. Risks and open items

- **Device model undecided.** The bridge and the per-user validity feature depend on it.
- Three copies of the payment engine will drift; extract a package soon.
- Reference numbers are manual proof only; fraud depends on the receptionist's check. No bank API verification in v1.
- Cross-system consistency: events can fail, so the link API needs retries and a reconcile job.
- Cutting off the door for unpaid freelancers affects their clients too; the trainer should be notified when this happens.
- A locked branch keeps its door open by design; apex disputes must be handled commercially.
- Biometric privacy: consent text at registration, and no biometric data stored on our servers.
