import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CircleCheck,
  ListTodo,
  Sparkles,
  Target,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getOwnLists, getOverview } from "@/lib/queries";
import { safeTimezone } from "@/lib/dates";
import { TaskItems } from "@/components/tasks/TaskItems";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { NewListButton } from "@/components/lists/NewListButton";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Overview" };

function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function OverviewPage() {
  const user = await requireUser();
  const tz = safeTimezone(user.timezone);
  const data = await getOverview(user.id, user.timezone);

  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat("en", { timeZone: tz, hour: "numeric", hour12: false }).format(now),
  );
  const displayName = user.name?.trim() || user.email.split("@")[0];
  const dateLine = new Intl.DateTimeFormat("en", {
    timeZone: tz,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  const { stats } = data;

  const ownLists = await getOwnLists(user.id);

  return (
    <div className="space-y-7">
      {/* Greeting */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">{dateLine}</p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">
            {greeting(hour)}, {displayName}
            <span className="text-accent">.</span>
          </h1>
          <p className="mt-1 text-sm text-muted">
            {stats.overdue > 0
              ? `${stats.overdue} task${stats.overdue === 1 ? " is" : "s are"} overdue — clear them first.`
              : stats.dueToday > 0
                ? `You have ${stats.dueToday} task${stats.dueToday === 1 ? "" : "s"} due today.`
                : stats.open > 0
                  ? `${stats.open} open task${stats.open === 1 ? "" : "s"} across your lists.`
                  : "Everything is done — enjoy the calm."}
          </p>
        </div>
        <NewListButton />
      </header>

      {data.pendingInvites > 0 && (
        <Link
          href="/shared"
          className="flex items-center gap-3 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm font-medium text-warn transition hover:brightness-95"
        >
          <Sparkles className="size-4 shrink-0" aria-hidden />
          You have {data.pendingInvites} pending list invitation
          {data.pendingInvites === 1 ? "" : "s"}.
          <ArrowRight className="ml-auto size-4" aria-hidden />
        </Link>
      )}

      {/* Stats */}
      <section aria-label="Statistics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={<ListTodo className="size-4" aria-hidden />}
          label="Open tasks"
          value={stats.open}
          hint={`${stats.done} completed in total`}
          tone="accent"
        />
        <StatCard
          icon={<Calendar className="size-4" aria-hidden />}
          label="Due today"
          value={stats.dueToday}
          hint={`${stats.doneToday} done today`}
          tone="warn"
        />
        <StatCard
          icon={<Target className="size-4" aria-hidden />}
          label="Overdue"
          value={stats.overdue}
          hint={stats.overdue > 0 ? "Needs attention" : "Nothing overdue 🎉"}
          tone={stats.overdue > 0 ? "danger" : "success"}
        />
        <StatCard
          icon={<CircleCheck className="size-4" aria-hidden />}
          label="This week"
          value={stats.doneThisWeek}
          hint="Tasks completed since Monday"
          tone="success"
        />
      </section>

      {/* Focus + progress */}
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section aria-labelledby="focus-heading" className="card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 id="focus-heading" className="text-base font-semibold tracking-tight">
                Today&apos;s focus
              </h2>
              <p className="text-xs text-muted">Overdue and due-today tasks, first things first.</p>
            </div>
            <Link href="/today" className="text-xs font-semibold text-accent hover:underline">
              Open Today
            </Link>
          </div>

          <div className="mb-4">
            <QuickAdd
              lists={ownLists.map((l) => ({ id: l.id, name: l.name }))}
              placeholder="Add a task for today…"
            />
          </div>

          {data.focus.length > 0 ? (
            <TaskItems items={data.focus} timezone={tz} showList />
          ) : (
            <EmptyState
              compact
              title="Nothing due today"
              description="Add something above, or enjoy the breathing room."
              icon={<Sparkles className="size-5" />}
            />
          )}
        </section>

        <section aria-labelledby="progress-heading" className="card flex flex-col p-5">
          <h2 id="progress-heading" className="text-base font-semibold tracking-tight">
            Overall progress
          </h2>
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4">
            <ProgressRing pct={stats.completionPct} />
            <p className="text-sm text-muted">
              <span className="font-semibold text-ink">{stats.done}</span> of{" "}
              <span className="font-semibold text-ink">{stats.total}</span> tasks complete
            </p>
          </div>
          <div className="border-t border-line pt-3">
            <h3 className="section-title mb-2">Your lists</h3>
            {ownLists.length > 0 ? (
              <ul className="space-y-1.5">
                {ownLists.slice(0, 6).map((list) => (
                  <li key={list.id}>
                    <Link
                      href={`/lists/${list.id}`}
                      className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition hover:bg-surface-2"
                    >
                      <span className="truncate font-medium">{list.name}</span>
                      <span className="ml-2 shrink-0 text-xs text-muted">
                        {list.counts.open} open
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-2 text-xs text-muted">
                No lists yet — create one to start tracking progress.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Upcoming + activity */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="upcoming-heading" className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="upcoming-heading" className="text-base font-semibold tracking-tight">
              Coming up
            </h2>
            <Link href="/upcoming" className="text-xs font-semibold text-accent hover:underline">
              View all
            </Link>
          </div>
          {data.upcoming.length > 0 ? (
            <div className="space-y-4">
              {data.upcoming.slice(0, 3).map((group) => (
                <div key={group.key}>
                  <h3 className="section-title mb-2">{group.heading}</h3>
                  <TaskItems items={group.items.slice(0, 4)} timezone={tz} showList />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              compact
              title="Nothing scheduled next"
              description="Tasks with due dates show up here — try adding one from a list."
              icon={<Calendar className="size-5" />}
            />
          )}
        </section>

        <section aria-labelledby="activity-heading" className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="activity-heading" className="text-base font-semibold tracking-tight">
              Recently completed
            </h2>
            <Link href="/completed" className="text-xs font-semibold text-accent hover:underline">
              History
            </Link>
          </div>
          {data.recentDone.length > 0 ? (
            <TaskItems items={data.recentDone} timezone={tz} showList showPriority={false} />
          ) : (
            <EmptyState
              compact
              title="No finished tasks yet"
              description="Tick something off — your progress story starts here."
              icon={<CircleCheck className="size-5" />}
            />
          )}
        </section>
      </div>

    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint: string;
  tone: "accent" | "warn" | "danger" | "success";
}) {
  const toneClasses = {
    accent: "bg-accent-soft text-accent",
    warn: "bg-warn-soft text-warn",
    danger: "bg-danger-soft text-danger",
    success: "bg-success-soft text-success",
  }[tone];

  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-muted">
        <span className={`grid size-7 place-items-center rounded-lg ${toneClasses}`}>
          {icon}
        </span>
        {label}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-muted">{hint}</p>
    </div>
  );
}

function ProgressRing({ pct }: { pct: number }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="relative size-36" role="img" aria-label={`${pct}% of tasks complete`}>
      <svg viewBox="0 0 120 120" className="size-36 -rotate-90">
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          strokeWidth="10"
          className="stroke-surface-2"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          className="stroke-accent transition-all duration-700"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <p className="text-3xl font-bold tracking-tight tabular-nums">{pct}%</p>
          <p className="text-[0.68rem] font-semibold tracking-wide text-muted uppercase">
            complete
          </p>
        </div>
      </div>
    </div>
  );
}
