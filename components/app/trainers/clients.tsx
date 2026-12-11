"use client";

import { DoorClosed, DoorOpen, Dumbbell, Fingerprint, Hourglass, Users } from "lucide-react";
import { Filter, FILTER_BAR } from "@/components/app/door/shared";
import { Empty, ErrorBox, Loading, Pager } from "@/components/app/ui-bits";
import { Combobox } from "@/components/app/pickers";
import { Section, type View } from "@/components/app/section-kit";
import { CHIP, PANEL, PersonCard } from "@/components/app/trainers/person-card";
import { useList } from "@/hooks/use-fetch";
import type { FreelanceClient, Freelancer } from "@/lib/types";
import { cn } from "@/lib/utils";

const GREEN = "var(--primary)";
const MENU = "var(--page, var(--orange))";

/** Clients mirrored from the trainer app, with what the door will do for them. Read-only. */
export function FreelanceClients({ view, trainer, setTrainer }: { view: View; trainer: string; setTrainer: (t: string) => void }) {
  const trainers = useList<Freelancer>("/freelancers/", { link_status: "active" });
  const list = useList<FreelanceClient>("/freelance-clients/", { trainer });
  return (
    <Section
      view={{ ...view, color: GREEN }}
      subtitle={list.loading ? "Fetching clients…" : `${list.count} ${list.count === 1 ? "client" : "clients"}`}
    >
      <div className={FILTER_BAR}>
        <Filter icon={Dumbbell} label="Trainer">
          <Combobox
            label="Trainer"
            className="h-10 w-full"
            value={trainer}
            onChange={setTrainer}
            searchPlaceholder="Search trainers…"
            empty="No trainer matches."
            options={[{ value: "", label: "All freelance trainers" }, ...trainers.rows.map((t) => ({ value: String(t.id), label: t.full_name }))]}
          />
        </Filter>
      </div>
      {list.loading && !list.rows.length ? (
        <Loading />
      ) : list.error ? (
        <ErrorBox message={list.error} onRetry={list.reload} />
      ) : list.rows.length === 0 ? (
        <Empty title="No clients" hint="Clients synced from the trainer app appear here." />
      ) : (
        <div>
          <ul className={cn("gym-fade-in grid gap-4 md:grid-cols-2", list.loading && "opacity-60")}>
            {list.rows.map((c) => {
              const unknown = c.allowed === null;
              return (
                <PersonCard
                  key={c.id}
                  color={unknown ? MENU : c.allowed ? GREEN : "var(--alert)"}
                  other={c.allowed ? MENU : GREEN}
                  mark={Users}
                  name={c.full_name}
                  line={
                    <>
                      <Dumbbell className="size-3 shrink-0" /> <span className="truncate">{c.trainer_name}</span>
                    </>
                  }
                  status={unknown ? "Not synced" : c.allowed ? "Allowed" : "Denied"}
                  statusIcon={unknown ? Hourglass : c.allowed ? DoorOpen : DoorClosed}
                >
                  <div className={cn(PANEL, "mt-auto flex items-center justify-between gap-3")}>
                    <span className="text-sm font-semibold text-[var(--tile)]">{unknown ? "Not at the door yet" : c.allowed ? "Door opens" : "Door stays shut"}</span>
                    <span className={CHIP} title="Machine ID on the door device">
                      <Fingerprint className="size-3.5 shrink-0 text-[var(--tile)]" /> {c.machine_id ? `Door ID #${c.machine_id}` : "No door ID"}
                    </span>
                  </div>
                </PersonCard>
              );
            })}
          </ul>
          <Pager page={list.page} pages={list.pages} setPage={list.setPage} count={list.count} />
        </div>
      )}
    </Section>
  );
}
