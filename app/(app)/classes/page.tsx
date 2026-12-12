"use client";

import * as React from "react";
import { Ban, CalendarDays, DoorOpen, Plus, Repeat, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Divider, NoAccess } from "@/components/app/ui-bits";
import type { View } from "@/components/app/section-kit";
import { DeleteSession } from "@/components/app/classes/delete-session";
import { AssignTrainers } from "@/components/app/classes/assign-trainers";
import { Bookings, SessionForm } from "@/components/app/classes/session-dialogs";
import { isOver, rangeFor, Sessions, type When } from "@/components/app/classes/sessions";
import { sessionState } from "@/components/app/classes/shared";
import { ClassTile } from "@/components/app/classes/tiles";
import { TemplateForm, Templates } from "@/components/app/classes/templates";
import { useAuth } from "@/lib/auth";
import { useAll } from "@/hooks/use-fetch";
import type { ClassSession, ClassTemplate } from "@/lib/types";

// The cards take turns between green and the colour of this page's menu button.
const GREEN = "var(--primary)";
const MENU = "var(--page, var(--indigo))";

const VIEWS: View[] = [
  { key: "sessions", label: "Events", hint: "In these dates", icon: CalendarDays, color: GREEN },
  { key: "templates", label: "Templates", hint: "Repeat weekly", icon: Repeat, color: MENU },
];

/** The ways to narrow the session list, shown inside the Sessions card. */
const STATES: View[] = [
  { key: "all", label: "All events", hint: "In these dates", icon: CalendarDays, color: GREEN },
  { key: "open", label: "Open seats", hint: "Can be booked", icon: DoorOpen, color: MENU },
  { key: "full", label: "Full", hint: "Waitlist only", icon: UsersRound, color: GREEN },
  { key: "cancelled", label: "Cancelled", hint: "Called off", icon: Ban, color: MENU },
];

export default function ClassesPage() {
  const { can } = useAuth();
  return can("classes") ? <Classes /> : <NoAccess />;
}

function Classes() {
  const { can } = useAuth();
  // The manager makes the classes; the reception books members in, takes attendance and fills open trainer places.
  const manage = can("classes", "create");
  const desk = can("classes", "edit");
  const [picked, setPicked] = React.useState("sessions");
  const [only, setOnly] = React.useState("all");
  const [when, setWhen] = React.useState<When>("upcoming");
  const [range, setRange] = React.useState(() => rangeFor("upcoming"));
  const sessions = useAll<ClassSession>("/class-sessions/", range);
  const templates = useAll<ClassTemplate>("/class-templates/");
  const [openId, setOpenId] = React.useState<number | null>(null);
  const [session, setSession] = React.useState<ClassSession | "new" | null>(null);
  const [assigning, setAssigning] = React.useState<ClassSession | null>(null);
  const [doomed, setDoomed] = React.useState<ClassSession | null>(null);
  const canDelete = can("classes", "delete");
  const [template, setTemplate] = React.useState<ClassTemplate | "new" | null>(null);

  const view = VIEWS.find((v) => v.key === picked) ?? VIEWS[0];
  // Only the classes of the chosen time are counted and listed. The classes a template made are
  // shown under Templates.
  const all = (sessions.data ?? []).filter((s) => !s.template && (when === "all" || isOver(s) === (when === "past")));
  const inView = (key: string) => (key === "all" ? all : all.filter((s) => sessionState(s).key === key));
  const state = STATES.find((v) => v.key === only) ?? STATES[0];
  const open = all.find((s) => s.id === openId) ?? null;

  return (
    <>
      <h1 className="sr-only">Events and classes</h1>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        {VIEWS.map((v) => (
          <ClassTile
            key={v.key}
            view={v}
            count={v.key === "templates" ? templates.data?.length : sessions.data ? all.length : undefined}
            on={view.key === v.key}
            onPick={() => {
              setPicked(v.key);
              setOnly("all");
            }}
            parts={
              v.key === "sessions"
                ? STATES.slice(1).map((p) => ({
                    view: p,
                    count: sessions.data ? inView(p.key).length : undefined,
                    on: view.key === "sessions" && only === p.key,
                    // A second click goes back to every session.
                    onPick: () => {
                      setOnly(view.key === "sessions" && only === p.key ? "all" : p.key);
                      setPicked("sessions");
                    },
                  }))
                : undefined
            }
          />
        ))}
      </div>

      <Divider />

      {view.key === "templates" ? (
        <Templates view={view} action={
          manage && <Button className="gym-press h-11 rounded-xl px-5 font-semibold shadow-[0_14px_28px_-14px_var(--primary)]" onClick={() => setTemplate("new")}>
            <Plus /> New template
          </Button>
        } state={templates} canDelete={canDelete} onEdit={manage ? setTemplate : undefined} />
      ) : (
        <Sessions view={{ ...state, color: GREEN }} action={
          manage && (
            <Button className="gym-press h-11 rounded-xl px-5 font-semibold shadow-[0_14px_28px_-14px_var(--primary)]" onClick={() => setSession("new")}>
              <Plus /> New event
            </Button>
          )
        } state={sessions} rows={inView(state.key)} range={range} setRange={setRange} when={when} setWhen={(w) => {
          setWhen(w);
          setRange(rangeFor(w));
        }} manage={manage} canEdit={can("classes", "edit")} onBookings={(s) => setOpenId(s.id)} onEdit={setSession} onAssign={setAssigning} onDelete={canDelete ? setDoomed : undefined} />
      )}

      <Dialog open={Boolean(session)} onOpenChange={(o) => !o && setSession(null)}>
        {session && <SessionForm session={session === "new" ? null : session} onClose={() => setSession(null)} onSaved={sessions.reload} onDelete={canDelete && session !== "new" ? () => setDoomed(session) : undefined} />}
      </Dialog>
      <Dialog open={Boolean(open)} onOpenChange={(o) => !o && setOpenId(null)}>
        {open && <Bookings session={open} manage={desk} author={manage} onChanged={sessions.reload} />}
      </Dialog>
      <Dialog open={Boolean(assigning)} onOpenChange={(o) => !o && setAssigning(null)}>
        {assigning && <AssignTrainers session={assigning} onClose={() => setAssigning(null)} onSaved={sessions.reload} />}
      </Dialog>
      <DeleteSession
        session={doomed}
        onClose={() => setDoomed(null)}
        onDeleted={() => {
          setSession(null);
          sessions.reload();
        }}
      />
      <Dialog open={Boolean(template)} onOpenChange={(o) => !o && setTemplate(null)}>
        {template && (
          <TemplateForm
            template={template === "new" ? null : template}
            onClose={() => setTemplate(null)}
            onSaved={() => {
              templates.reload();
              sessions.reload();
            }}
          />
        )}
      </Dialog>
    </>
  );
}
