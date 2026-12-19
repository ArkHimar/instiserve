import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ListTodo } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getUpcoming } from "@/lib/queries";
import { safeTimezone } from "@/lib/dates";
import { TaskItems } from "@/components/tasks/TaskItems";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Upcoming" };

export default async function UpcomingPage() {
  const user = await requireUser();
  const tz = safeTimezone(user.timezone);
  const { groups, undatedOpen } = await getUpcoming(user.id, user.timezone);

  const total = groups.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Upcoming</h1>
        <p className="mt-1 text-sm text-muted">
          {total > 0
            ? `${total} dated task${total === 1 ? "" : "s"} over the next three weeks.`
            : "The next three weeks, day by day."}
        </p>
      </header>

      {groups.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            title="Nothing scheduled yet"
            description="Tasks with due dates appear here, grouped by day — a calm look at what's ahead."
            icon={<CalendarDays className="size-5" />}
          />
          {undatedOpen > 0 && (
            <p className="text-center text-sm text-muted">
              {undatedOpen} open task{undatedOpen === 1 ? " has" : "s have"} no due
              date yet —{" "}
              <Link href="/tasks" className="font-semibold text-accent hover:underline">
                add one from My Tasks
              </Link>
              .
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-7">
          {groups.map((group) => (
            <section key={group.key} aria-label={group.heading} className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="section-title">{group.heading}</h2>
                <span className="text-xs text-muted">
                  {group.items.length} task{group.items.length === 1 ? "" : "s"}
                </span>
              </div>
              <TaskItems items={group.items} timezone={tz} showList />
            </section>
          ))}

          {undatedOpen > 0 && (
            <p className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-surface/60 px-4 py-3 text-sm text-muted">
              <ListTodo className="size-4" aria-hidden />
              {undatedOpen} more open task{undatedOpen === 1 ? "" : "s"} without a
              due date —{" "}
              <Link href="/tasks" className="font-semibold text-accent hover:underline">
                schedule them
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
