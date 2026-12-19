import type { Metadata } from "next";
import { CircleCheck, History } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getCompleted } from "@/lib/queries";
import { safeTimezone } from "@/lib/dates";
import { TaskItems } from "@/components/tasks/TaskItems";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Completed" };

export default async function CompletedPage() {
  const user = await requireUser();
  const tz = safeTimezone(user.timezone);
  const { groups, total, todayCount } = await getCompleted(user.id, user.timezone);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Completed</h1>
          <p className="mt-1 text-sm text-muted">
            {total > 0 ? (
              <>
                <span className="font-semibold text-ink">{total}</span> task
                {total === 1 ? "" : "s"} finished ·{" "}
                <span className="font-semibold text-success">{todayCount}</span> today
              </>
            ) : (
              "Your record of finished work — reopen anything that needs another pass."
            )}
          </p>
        </div>
        <div
          aria-hidden
          className="grid size-11 place-items-center rounded-full bg-success-soft text-success"
        >
          <CircleCheck className="size-5" />
        </div>
      </header>

      {groups.length === 0 ? (
        <EmptyState
          title="Nothing completed yet"
          description="Tick off a task anywhere in Tavo and it will land here with its completion time."
          icon={<History className="size-5" />}
        />
      ) : (
        <div className="space-y-7">
          {groups.map((group) => (
            <section key={group.key} aria-label={group.heading} className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="section-title">{group.heading}</h2>
                <span className="text-xs text-muted">
                  {group.items.length} completed
                </span>
              </div>
              <TaskItems items={group.items} timezone={tz} showList showPriority={false} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
