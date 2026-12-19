import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, CalendarCheck, PartyPopper } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getToday } from "@/lib/queries";
import { safeTimezone, ymdInTz } from "@/lib/dates";
import { getOwnLists } from "@/lib/queries";
import { TaskItems } from "@/components/tasks/TaskItems";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage() {
  const user = await requireUser();
  const tz = safeTimezone(user.timezone);
  const [data, lists] = await Promise.all([
    getToday(user.id, user.timezone),
    getOwnLists(user.id),
  ]);

  const todayKey = ymdInTz(new Date(), tz);
  const hasAny =
    data.overdue.length > 0 || data.dueToday.length > 0 || data.doneToday.length > 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Today</h1>
        <p className="mt-1 text-sm text-muted">
          {data.overdue.length > 0
            ? `${data.overdue.length} overdue · ${data.dueToday.length} due today`
            : data.dueToday.length > 0
              ? `${data.dueToday.length} task${data.dueToday.length === 1 ? "" : "s"} due today`
              : "Nothing is due today — get ahead with what matters next."}
        </p>
      </header>

      <QuickAdd
        lists={lists.map((l) => ({ id: l.id, name: l.name }))}
        defaultDueDate={todayKey}
        placeholder="Add a task due today…"
      />

      {!hasAny && (
        <EmptyState
          title="A clear day"
          description="No overdue or due-today tasks. Add one above or plan ahead in Upcoming."
          icon={<PartyPopper className="size-5" />}
          action={
            <Link href="/upcoming" className="btn btn-outline btn-sm">
              Plan something for later
            </Link>
          }
        />
      )}

      {data.overdue.length > 0 && (
        <section aria-labelledby="overdue-heading" className="space-y-2">
          <h2
            id="overdue-heading"
            className="section-title flex items-center gap-1.5 !text-danger"
          >
            <AlarmClock className="size-3.5" aria-hidden />
            Overdue · {data.overdue.length}
          </h2>
          <TaskItems items={data.overdue} timezone={tz} showList />
        </section>
      )}

      {data.dueToday.length > 0 && (
        <section aria-labelledby="duetoday-heading" className="space-y-2">
          <h2 id="duetoday-heading" className="section-title flex items-center gap-1.5 !text-warn">
            <CalendarCheck className="size-3.5" aria-hidden />
            Due today · {data.dueToday.length}
          </h2>
          <TaskItems items={data.dueToday} timezone={tz} showList />
        </section>
      )}

      {data.doneToday.length > 0 && (
        <section aria-labelledby="donetoday-heading" className="space-y-2">
          <h2 id="donetoday-heading" className="section-title !text-success">
            Completed today · {data.doneToday.length}
          </h2>
          <TaskItems items={data.doneToday} timezone={tz} showList showPriority={false} />
        </section>
      )}
    </div>
  );
}
