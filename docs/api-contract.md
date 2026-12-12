# Gym backend API contract (what the front ends call)

Backend: `gym-user/BackEnd` (Django + DRF). Base URL = `NEXT_PUBLIC_API_URL` / `EXPO_PUBLIC_API_URL`, which already ends in `/api`. Source of truth is the code: `BackEnd/apps/*/urls.py`, `views.py`, `serializers.py`. Full design: `docs/gym-platform-spec.md`.

Run it: `BackEnd\.venv\Scripts\python.exe BackEnd\manage.py runserver` (the user creates the apex admin with `manage.py createsuperuser`, which asks only for a username and password and makes an `apex_admin`; `manage.py create_apex_admin --username apex` also works).

## Conventions
- **Auth:** `POST /auth/login/ {username,password}` returns `{access, refresh, user}`. Send `Authorization: Bearer <access>`. `POST /auth/refresh/ {refresh}`, `GET /auth/me/`, `POST /auth/change-password/ {old_password,new_password}`. Access tokens last 30 minutes.
- `user = {id, username, name, phone, role, custom_role, must_change_password, owner_group_id, tenant:{id,name,tin,status}|null, permissions:{module:[actions]}}`. **Hide UI from `permissions`**, never from the role name. If `must_change_password` is true, force a password change first.
- **Roles:** `apex_admin`, `sales_agent` (gym-admin); `owner` (gym-owner); `manager`, `receptionist`, `employee_trainer`, `accountant` (gym-user); `member` (gym-client).
- **Pagination:** list endpoints return `{count,next,previous,results}` (page size 50, `?page=`).
- **Errors:** `{detail, code}` or `{detail:"Validation failed.", code:"validation_error", errors:{field:[...]}}`. A locked branch returns `403 {code:"tenant_locked"}` on everything except billing; show a "pay your yearly fee" screen.
- **Tenant scoping:** branch staff and members are scoped to their own branch automatically. Owners and apex pass `?tenant=<id>` on branch-scoped endpoints.
- **Money:** decimal strings (`"1500.00"`), currency ETB. **Dates:** ISO, Gregorian. Language: English only.
- **References:** Telebirr/CBE reference numbers are normalized to upper case and unique across the whole system.

## Platform (gym-admin: apex_admin, sales_agent read-only)
- `GET/POST /apex/tenants/`, `GET/PATCH /apex/tenants/{id}/` (`?tin=`, `?status=`, `?q=`). `POST /apex/tenants/{id}/lock|unlock|suspend|activate/`.
  Create body (the create-tenant sheet): `{name, tin(10 digits), city, address, phone, modules[], member_limit, staff_limit, setup_fee, yearly_fee, owner:{username,password,first_name,last_name,phone}}` or `owner_group:<id>` for another branch of an existing owner. Module keys: `memberships`(always on), `access_control`, `classes`, `payments`, `inventory`, `hr`, `marketing`, `equipment`.
- `GET /branch-requests/?status=`, `POST /branch-requests/{id}/approve/ {tin, setup_fee, yearly_fee, modules?, member_limit?, staff_limit?}`, `POST .../reject/ {note}`.
- `GET /apex/invoices/?tenant=&status=&kind=`, `GET /apex/payments/?status=`, `POST /apex/payments/{id}/approve/`, `POST /apex/payments/{id}/reject/ {note}`.
- `GET /audit/?tenant=&action=&entity=`.

## Owner (gym-owner)
- `GET /my/branches/` (the owner's group). `POST /branch-requests/ {name, city, address, phone, tin?}`; `GET /branch-requests/`.
- `GET /reports/group/?from=&to=` (all branches + apex status), `GET /reports/summary/?tenant=<id>&from=&to=`.
- **Yearly payment:** `GET /apex/invoices/` then `POST /apex/payments/ {invoice_ids:[..], method:"telebirr|cbe|cash", reference, amount}`. `amount` MUST equal the sum of the chosen invoices or the call fails with `errors.amount`. Only `due`/`overdue` invoices can be paid. `GET /apex/payments/` for history (`lines[]` per branch).
- Managers use the same two endpoints for their own branch.

## Branch staff (gym-user)
- **Members:** `GET/POST /members/` (`?q=`, `?status=`); create `{full_name, phone, biometric_consent:true, plan, joined_on?, gender?, birth_date?, photo_url?, first_payment?:{method, reference?}}`. The response includes the allocated `machine_id`. `PATCH /members/{id}/` (status `active|frozen|inactive`). `GET /members/{id}/payment-status/`. `POST /members/{id}/issue-credentials/` returns `{username, temporary_password}` shown once.
- **Plans:** `/plans/` CRUD (`cycle`: daily, weekly, monthly, quarterly, yearly).
- **Instructions:** `/payment-instructions/` (`?member=`), body `{member, billing_cycle, amount, is_prepayment, start_ask_days, grace_days, periods:[{start_date,end_date,amount,is_trial}]}`.
- **Approval queue (receptionist only for approve/reject):** `GET /payment-requests/?status=&subject=member|freelancer`; `POST /payment-requests/generate/ {member}|{freelancer}`; `POST .../{id}/approve/ {method?, reference?}`, `.../reject/ {note}`, `.../submit/ {method, reference}`. Rows include `expected_amount` and `customized_amount` (show a discount marker).
- **Walk-ins (receptionist):** `GET/POST /walk-ins/` (`?valid=1`), create `{full_name?, phone?, amount, method, reference?}`; response has `seconds_left`.
- **Freelancers:** `GET/POST /freelancers/` (`?link_status=pending`), create `{full_name, phone, trainer_ref?, billing_cycle, amount, biometric_consent:true}`; `POST /freelancers/{id}/accept/ {billing_cycle, amount, biometric_consent}`, `.../remove/`; `PATCH`; `GET .../payment-status/`. `GET /freelance-clients/?trainer=` (read-only, with `allowed`).
- **Door:** `GET/POST /door/devices/` (create returns the bridge `token` once), `POST /door/devices/{id}/rotate-token/`, `GET /door/identities/?person_type=&allowed=&q=`, `GET /door/events/?result=deny&from=&to=`.
- **Manager:** `/staff/` (create `{username,password,role,first_name,last_name,phone}`; optional profile `{email, gender: male|female, specialty, years_experience: 0-60, photo_url, certifications: [image url, max 10]}`; `biometric_consent: true` is required to create a receptionist or employee trainer, who then gets a `machine_id` and a door identity (`person_type` = their role) that is allowed while the account is active. A manager gives their own consent with `PATCH /staff/{id}/ {biometric_consent: true}`. The attendance report has "Trainer attendance", "Reception attendance" and "Manager attendance" tables), `/roles/` (custom roles `{name, base_role, permissions:["module:action"]}`), `/bank-accounts/` (`bank: cbe|telebirr`), `/audit/`, `GET /reports/summary/?from=&to=`.

## Member (gym-client)
- `GET /me/member/` (profile + `payment` status: `phase` is `covered|upcoming|ask|grace|blocked`, `due_on`, `days_left`, `amount`), `GET /me/payment-requests/`, `POST /me/payment-requests/{id}/submit/ {method:"telebirr|cbe", reference}`, `GET /me/bank-accounts/`.
- Cash is paid at the desk; the app only shows the amount due.
- Entry status: show "can enter" unless `payment.phase == "blocked"`.

## Phase 2 (added after the first contract)

New roles/permissions: the login `permissions` map now also carries `classes`, `workouts`, `announcements`, `cashbook`, `notifications`, `group`, `support`, `feedback` (and for apex: `platform`, `leads`, `agents`). Hide UI from it as before.

New error codes: `module_disabled` (403, the branch does not subscribe to that module, e.g. `classes`), `tenant_pending` (409, link API: the gym is registered but apex has not activated it), booking codes below. A locked branch still reaches billing, `/notifications/`, `/support/...`, `/feedback/`, `/my/group/` and `/my/managers/`.

**Notation:** "list" = paginated `{count,next,previous,results}`. Roles: `mgr` manager, `rec` receptionist, `acc` accountant, `trn` employee trainer, `own` owner, `apex` apex_admin, `agent` sales_agent, `mem` member.

### Notifications and announcements
- `GET/POST /announcements/`, `GET/PATCH/DELETE /announcements/{id}/`: body `{title, body, audience:"member|staff|all", published_at?, expires_at?}` (default audience `member`; `published_at` defaults to now, a future time schedules it). Rows add `created_by_name`, `updated_at`. Filters `?active=1`, `?audience=`. **Only the manager writes** (rec, trn: read only). Audience `staff` = receptionists and employee trainers only (not the manager). Creating one notifies the audience.
- `GET /announcements/feed/` (any signed-in mgr, rec, trn, mem): the user's own branch, published only, newest first, expired included. Audience by role: mem -> member+all; rec, trn -> staff+all; mgr -> all three. Paged `{count,next,previous,results}` (200 per page). Rows `{id,title,body,audience,published_at,expires_at,updated_at,created_by_name,is_expired}`. Read only, needs no module permission. Closing is per device: clients keep a local set of dismissed keys `"<id>:<updated_at>"` (the `updated_at` string exactly as returned), so an edited announcement shows again. No server-side dismissal.
- `GET /me/announcements/` (mem): kept as before: published, unexpired, audience member or all. Rows `{id,title,body,published_at,expires_at}`.
- `GET /notifications/` (staff, owner, apex, agent) and `GET /me/notifications/` (member): own notifications, newest first, `?unread=1`. Row `{id, kind, title, body, data, is_read, read_at, created_at}`.
- `POST /notifications/{id}/read/`, `POST /notifications/read-all/` returns `{marked, unread:0}`, `GET /notifications/unread-count/` returns `{unread}`. The same three exist under `/me/notifications/`.
- `kind` values: `payment_due`, `payment_grace`, `payment_blocked`, `membership_expiring`, `payment_approved`, `payment_rejected` (to the member); `apex_invoice_due`, `apex_invoice_overdue`, `apex_locked` (to owner and manager; `data.tenant_id`, `data.invoice_id`); `branch_request_approved`, `branch_request_rejected` (to the owner); `announcement`; `class_waitlist_promoted`, `class_cancelled` (member); `new_lead`, `lead_assigned`, `feedback_received`, `support_message` (apex), `support_reply` (the thread opener). `data` holds ids for deep links.
- `POST /push-tokens/ {token, platform:"ios|android|web"}` returns 201 (the token moves to the caller if another user had it). `DELETE /push-tokens/ {token}` or `?token=` returns 204. Call on sign-in and sign-out. The server sends through Expo only when `EXPO_PUSH_ENABLED=true`.
- Daily job (server side, not an endpoint): `manage.py generate_notifications [--date YYYY-MM-DD]`.

### Classes (module key `classes`; the branch must have it in `modules`)
Staff (`mgr` full, `rec` view/create/edit, `trn` view/edit and only their own sessions):
- `GET/POST /class-templates/`, `GET/PATCH/DELETE /class-templates/{id}/`: `{name, description?, trainer?(user id), weekdays:[0=Mon..6] (or a single weekday), start_time:"18:00", duration_minutes, capacity, room?, cancel_cutoff_minutes(120), is_active, starts_on?:"YYYY-MM-DD", weeks?:1-52, generate_weeks?}`. `ongoing: true` with `starts_on` means no end date (`weeks` is cleared): sessions exist 8 weeks ahead and more are added as the session lists are read and by the daily job. With `starts_on` and `weeks` (both or neither) the sessions on those days are made on create, and missing ones added when the days or run are changed. `POST /class-templates/{id}/generate/ {weeks:1-26}` returns `{created, sessions}` (idempotent).
- `GET/POST /class-sessions/`, `GET/PATCH/DELETE /class-sessions/{id}/`: `{name, description?, trainer?, starts_at, ends_at?(default +1h), capacity, room?, cancel_cutoff_minutes}`. Rows add `status scheduled|cancelled`, `booked_count`, `waitlist_count`, `seats_left`, `trainer_name`. Filters `?from=&to=&trainer=&status=`. Delete only when there are no live bookings. Raising `capacity` promotes the waitlist.
- `POST /class-sessions/{id}/cancel/ {reason?}` cancels the session and every booking (members are notified). `GET /class-sessions/{id}/bookings/?status=`. `POST /class-sessions/{id}/attendance/ {marks:[{booking, attended:bool}]}` (trn: own class only). `POST /class-sessions/{id}/book/ {member}` (the desk books a member in).
- `GET /class-bookings/?session=&member=&status=`, `POST /class-bookings/{id}/cancel/` (staff; ignores the cutoff).
- Employee trainer: `GET /trainer/schedule/?from=&to=` (own sessions, default next 14 days; same row shape as sessions).

Member (gym-client). `{id}` is the **session** id:
- `GET /me/classes/?from=&to=` upcoming scheduled sessions (default 14 days): `{id,name,description,trainer_name,starts_at,ends_at,capacity,room,cancel_cutoff_minutes,status,seats_left,my_booking:{id,status,waitlist_position}|null,template:id|null,kind:"event"|"class"}`.
- `POST /me/classes/{id}/book/` returns 201 `{booking:{id,status:"booked|waitlist"}, session}`. `POST /me/classes/{id}/cancel/` returns `{session}`. `GET /me/bookings/?upcoming=1` rows `{id,status:"booked|waitlist|cancelled|attended",session,created_at}`.
- Error `code`s: `member_not_active` 403, `no_payment_plan` 403, `payment_overdue` 403 (blocked members cannot book; ask and grace phases can), `already_booked` 409, `session_cancelled` 409, `session_started` 409, `cancel_cutoff` 409 (members only, for a confirmed seat; a waitlisted member can always leave), `not_cancellable` 409. One booking per member per session; a cancelled booking is reused on re-book. When a booked member cancels, the oldest waitlisted member is promoted and notified.

### Events, classes and templates
One table, `class-sessions`, holds both. **A template makes classes; anything scheduled on its own is an event.** Session rows carry `kind: "event"|"class"` (also on `/me/classes/` and `/me/bookings/` sessions, `/trainer/schedule/` and `/trainer/day/`). `template` is the template id or null. Deleting a template turns its sessions into events. Paths and field names are unchanged. UI wording: "Events", "Classes", "Templates".

### Remark (module `remarks`: mgr view; rec view/create/edit)
Custom roles built on receptionist need `remarks:view|create|edit` granted. Dates are `YYYY-MM-DD`; a range is at most a year.
- `GET /remarks/outcomes/?from=&to=&trainer=&kind=event|class&state=pending|done|not_done` (default last 30 days; needs tenant module `classes`): past, not cancelled sessions that had a trainer. `{from,to,summary:{pending,done,not_done},count,results:[{session,name,kind,starts_at,ends_at,room,trainers:[{id,name}],outcome:null|{id,done,reason,marked_by_name,marked_at,acknowledged_at}}]}`. Not paginated.
- `PUT /remarks/outcomes/{session_id}/ {done: bool, reason?}` (rec). `reason` (max 500) is required when `done` is false. Returns the row. An outcome is final: marking a session again gives 409 `already_marked`.
- `GET /remarks/reviews/?kind=plan|progress&status=pending|accepted|sent_back&trainer=&page=`: what employee trainers wrote (members' own progress entries are excluded). `{summary:{pending,accepted,sent_back},count,page,page_size:50,results:[{kind,id,trainer,trainer_name,member,member_name,title,date,updated_at,status,comment,reviewed_by_name,reviewed_at,content}]}`. `content` is `{notes,days,is_active}` for a plan, `{weight,body_fat,measurements,note}` for progress.
- `POST /remarks/reviews/{plan|progress}/{id}/ {decision:"accepted"|"sent_back", comment?}` (rec). `comment` (max 500) is required to send back. Returns the row. A decision is final: deciding an entry that is not `pending` gives 409 `already_reviewed`; the trainer editing it makes it `pending` again.
- `GET /remarks/feedback/?trainer=&from=&to=` (default 90 days) `{from,to,count,results:[{id,trainer,trainer_name,message,author_name,created_at,acknowledged_at}]}`. `POST /remarks/feedback/ {trainer, message}` (rec) returns 201.
- `GET /remarks/activity/?from=&to=&trainer=`: `{from,to,count,results:[{type:"outcome"|"review"|"feedback",id,at,ok:bool|null,trainer_name,title,kind,detail,by_name}]}`, newest first, first 200. An outcome re-marked shows once.
- `GET /remarks/report/?from=&to=&trainer=`: `{from,to,trainers:[{trainer,name,events:{done,not_done,pending},classes:{done,not_done,pending},plans:{accepted,sent_back},progress:{accepted,sent_back},feedback}],not_done:[{session,name,kind,starts_at,trainer_names,reason}]}`. Review counts are decisions made in the range (a send-back and a later accept both count).
- **Plans and progress entries** (`/workout-plans/`, `/progress/`) now also return `review_status: "pending"|"accepted"|"sent_back"`, `review_comment`, `reviewed_at` (read only). Changing a plan's `title|notes|days`, or an entry's `date|weight|body_fat|measurements|note`, returns it to `pending` (after a send-back or an accept).

Employee trainer (no module permission; the role is checked):
- `GET /trainer/remarks/?unacknowledged=1`: `{unacknowledged: n, outcomes:[{id,session,name,kind,starts_at,done,reason,marked_by_name,marked_at,acknowledged_at}], reviews:[{id,kind:"plan"|"progress",entry,title,member,member_name,decision,comment,reviewed_by_name,created_at,acknowledged_at,current_status}], feedback:[feedback rows]}`; up to 100 of each, newest first.
- `POST /trainer/remarks/{outcome|review|feedback}/{id}/acknowledge/` returns `{id, acknowledged_at}` (the `id` from the lists above). Resubmitting a sent-back entry is just editing it.
- `GET /trainer/day/?date=` (default today): `{date, weekday:"Monday", sessions:[session rows as in /class-sessions/], plans:[{plan,member,member_name,title,day_name,exercises,review_status}]}`. `plans` are the active plans this trainer wrote, for members still assigned to them, with a `days[].day` matching that weekday ("Monday", "monday" or "Mon"). One row per matching day. `sessions` is empty if the branch has no `classes` module.
- `GET /trainer/schedule/?from=&to=` is unchanged apart from `kind`.
- New notification kinds: `outcome_marked` (`data.session_id`), `review_decided` (`data.kind,id,member_id`), `trainer_feedback` (`data.feedback_id`), all to the trainer.

### Workouts, progress, trainer portal (module `workouts`)
- `Member` now has `assigned_trainer` (user id) and `assigned_trainer_name`. `POST /members/{id}/assign-trainer/ {trainer: <user id>|null}` (mgr, rec; the trainer must be an active `employee_trainer` of the branch). `GET /trainers/` returns `[{id,name,phone,clients,email,gender,specialty,years_experience,photo_url,certifications,joined_on,machine_id,biometric_consent}]` for the dropdown and trainer page (needs `members:view`).
- `GET/POST /workout-plans/`, `GET/PATCH/DELETE /workout-plans/{id}/` `?member=&trainer=&active=1` (`trainer` = who wrote it): `{member, title, notes?, days:[{day?, name, exercises:[{name, sets?, reps?, rest_seconds?, note?}]}], is_active}`. trn: full access for assigned members only (others get 403/404); mgr and rec read everything in the branch.
- `GET/POST /progress/`, `GET/PATCH/DELETE /progress/{id}/` `?member=&trainer=` (`trainer` = members assigned to them): `{member, date?(today), weight?(kg), body_fat?(%), measurements?:{waist:82,...cm}, note?}` (at least one value). Same scoping.
- Trainer: `GET /trainer/clients/?q=&status=` returns `{count, results:[{id,full_name,phone,photo_url,status,plan_name,joined_on,active_workout_plan:{id,title}|null,last_progress_on}]}` (members assigned to me; not paginated).
- Member: `GET /me/workout-plans/?active=1`, `GET /me/workout-plans/{id}/` (read only); `GET/POST /me/progress/` (`{date?, weight?, body_fat?, measurements?, note?}`), `DELETE /me/progress/{id}/` (only entries the member logged).

### Cashbook (module `cashbook`)
- `GET/POST /expenses/`, `GET/PATCH/DELETE /expenses/{id}/` `?from=&to=&category=`: `{category: rent|utilities|salary|equipment|supplies|maintenance|marketing|other, amount(>0), note?, spent_on?(today)}`. acc and mgr write; rec and own read. A day with a locked closing rejects changes.
- `GET /cashbook/daily/?date=YYYY-MM-DD` returns `{date, scope:"branch|own_shift", cash_in:{payments,walk_ins,total,payment_count,walk_in_count}, expenses, net_cash, non_cash:{telebirr,cbe}, closings[], locked}`. Cash in = approved cash payment requests (by decision date) + cash walk-ins. A receptionist sees only the cash they handled (`scope:"own_shift"`).
- `GET/POST /cash-closings/`, `GET/PATCH/DELETE /cash-closings/{id}/` `?from=&to=`: create `{date?(today, not future), shift: morning|afternoon|evening|full_day, opening?, counted, note?}`. The server computes `cash_in`, `expenses`, `expected = opening + cash_in - expenses` and `difference = counted - expected`; the client cannot set them. rec creates their own shifts (their own cash only) and sees only their closings; one closing per day, shift and person. acc and mgr close the whole branch day, PATCH (recomputes) and delete unlocked closings. `POST /cash-closings/{id}/lock/` (acc, mgr), `POST .../unlock/` (mgr only). Locked rows cannot change.

### Branch and owner profile
- `GET/PATCH /branch/` (mgr; apex with `?tenant=`; owners use `/my/branches/`): `{name, city, address, phone, logo_url}` editable; `id, tin, status, modules, member_limit, staff_limit` read only.
- `GET/PATCH /my/group/` (own): `{id, name (company name), contact_name, contact_phone, contact_email, branch_count}`.
- `GET /my/managers/` (own): `{count, results:[{id,username,name,phone,is_active,last_login,branch:{id,name,tin,status}}]}`.
- `GET /me/member/` `branch` is now `{id,name,tin,address,phone,city,logo_url}`; the profile also has `assigned_trainer_name`.
- TINs starting with `000` are rejected (`errors.tin`) everywhere; that prefix is reserved for trainer-app placeholder TINs.

### Platform extras (gym-admin)
- `POST /public/signups/ {name, phone, gym_name, city?, source?: web|referral|other}`: no auth, 5 per hour per IP (then 429), always `201 {detail}` and never returns tenant data (a repeat within a day and the honeypot field `website` are swallowed).
- `GET/POST /apex/leads/`, `GET/PATCH /apex/leads/{id}/` `?status=&agent=&q=`: `{name, phone, gym_name, city, source, status: new|contacted|won|lost, note, assigned_agent, created_tenant}`. apex sees and assigns all; agent sees and edits only leads assigned to them (a lead an agent creates is assigned to them with `source:"agent"`). `POST /apex/leads/{id}/convert/ {tenant}` (apex): links the tenant, marks the lead `won`, and credits the lead's agent if the tenant has none.
- Tenant attribution: `PATCH /apex/tenants/{id}/ {sales_agent: <agent user id>}`. Tenant rows now also carry `status_reason`.
- `GET /apex/agents/` (apex: all; agent: self) `{count, results:[{id,username,name,first_name,last_name,phone,is_active,setup_percent,yearly_percent,tenants,leads:{new,contacted,won,lost}}]}`; `POST /apex/agents/ {username,password,first_name?,last_name?,phone?,setup_percent?,yearly_percent?}` (apex; forces a password change); `PATCH /apex/agents/{id}/ {first_name?,last_name?,phone?,is_active?,setup_percent?,yearly_percent?}` (apex).
- `GET /apex/agents/{id}/commission/?from=&to=` (apex; an agent only their own) returns `{agent, range, rule:{setup_percent,yearly_percent}, base:{setup,yearly}, commission:{setup,yearly,total}, lines:[{payment_id,decided_at,tenant,kind,amount,percent,commission}]}`. Commission = percent of the setup/yearly invoice amounts paid by **approved** apex payments decided in the range, for tenants whose `sales_agent` is that agent.
- `POST /apex/tenants/{id}/lock|unlock|suspend|activate/ {reason?}` (max 240 chars) stores `status_reason` (cleared when none is sent) and audits it (`detail.reason`). Locking or suspending notifies the owner and manager.
- `GET /apex/owners/?q=` returns a list of `{id,username,name,phone,is_active,must_change_password,last_login,owner_group:{id,name},branches:[{id,name,tin,status}]}`. `POST /apex/owners/{id}/reset-password/` returns `{username, temporary_password}` (shown once; the owner must change it at sign-in). `GET /apex/owner-groups/` returns a list of `{id,name,contact_name,contact_phone,contact_email,owners[],branches[]}`. Apex only.
- `GET /apex/summary/?year=` returns `{tenants:{total,by_status:{pending,active,locked,suspended}}, overdue_invoices:{count,amount}, payments_waiting, pending_branch_requests, new_leads, open_support_threads, revenue:{year,yearly_fees,setup_fees,total}}` (revenue from approved apex payments decided that year). Apex only.
- Feedback: `POST /feedback/ {kind: feedback|bug|idea, body}` (own, mgr, rec; also works on a locked branch); `GET /feedback/` (own items; apex: all, `?status=&kind=&tenant=`); `PATCH /feedback/{id}/ {status: new|reviewed|planned|done|dismissed, admin_note}` (apex only). Rows `{id,kind,body,status,admin_note,from_name,from_role,tenant,tenant_name,created_at}`.
- Support chat (own and mgr with apex): `GET /support/threads/` (`?status=&unread=1`; tenant users see the threads they opened, apex sees all, `?tenant=`), `POST /support/threads/ {subject, body, tenant?(owner only, optional)}`, `GET /support/threads/{id}/`, `GET/POST /support/threads/{id}/messages/` (`{body}`; a message reopens a closed thread; message rows `{id,side:"tenant|apex",sender,sender_name,body,created_at}`), `POST .../read/`, `POST .../close/`, `POST .../reopen/`, `GET /support/threads/unread-count/` returns `{threads, messages}`. Thread rows `{id,subject,status:open|closed,tenant,tenant_name,opened_by_name,opened_by_role,unread,last_message{side,body,created_at},last_message_at}`. `unread` = messages from the other side since the viewer's side last read. Poll `unread-count` (or `/notifications/unread-count/`).

### Link API changes (server to server)
- Claim, payments, bank-accounts and the other link calls return `409 {code:"tenant_pending"}` when the TIN exists but the branch is still `pending`; an unknown TIN stays `404`. `by-tin` is unchanged and reports `status`.
- Freelancer payment decisions emit exactly `payment_approved` and `payment_rejected` (payload `{tin, request_id, period_start, period_end, amount, status}`). Other kinds: `link_activated`, `link_removed`.
- Undelivered events (when `TRAINER_LINK_URL` is set) are retried with backoff (1, 2, 4 ... minutes, capped at 6 h) and dead-lettered after `LINK_MAX_ATTEMPTS` (8). Pulling `GET /api/link/events/` is unaffected. `manage.py reconcile_link [--dry-run] [--no-retry] [--revive-dead] [--tin T] [--json]` reports and repairs drift between gym state and what the trainer system reported.

### Still not available
Diet plans, store, wearables, temporary walk-in biometric enrollment (out of scope for v1).

- **Pricing catalog (apex only, `platform` module):** `GET/POST /apex/pricing-rules/`, `PATCH/DELETE /apex/pricing-rules/{id}/` with `{modules[], max_members, setup_fee, yearly_fee, description, is_active}`. `GET /apex/pricing-rules/quote/?modules=a,b&member_limit=N` returns the rule that prices that combination (exact module set, smallest `max_members` that covers the limit) or 404 `no_pricing_rule`.
- **Create tenant (changed):** `POST /apex/tenants/ {name, tin, modules[], member_limit, logo_url?, sales_agent?, manager?:{username,password,first_name?,last_name?,phone?}}`. `setup_fee`/`yearly_fee` are taken from the pricing catalog when both are omitted (400 when no rule matches); sending both still overrides. `owner` and `owner_group` are optional: with neither, an owner group named after the gym is created. `staff_limit` defaults to 10. The optional `manager` becomes a branch manager (must change the password at first sign-in).
- **Owner later:** `POST /apex/tenants/{id}/owner/ {username,password,first_name?,last_name?,phone?}` creates an owner login for the gym's owner group (`tenants:edit`, so not sales agents). Returns 201 `{id, username, name, owner_group}`.

- **Apex-started chats:** `POST /support/threads/ {tenant, subject, body}` as apex starts a conversation with a gym (all its managers and the group's owners can read and answer it; `started_by_apex` on the thread). `POST /support/threads/broadcast/ {subject, body, tenants:[ids] | all:true}` (apex only) does the same for several active gyms and returns `{sent}`.
