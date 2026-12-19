"use client";

import { useMemo, useState } from "react";
import { Funnel, Search, X } from "lucide-react";
import { TaskItems } from "@/components/tasks/TaskItems";
import type { TaskRowItem } from "@/components/tasks/TaskRow";
import { EmptyState } from "@/components/ui/EmptyState";

type Scope = { id: string; name: string; color: string };

type ExplorerProps = {
  tasks: (TaskRowItem & { createdAt: string | Date })[];
  scopes: Scope[];
  timezone: string;
};

type Status = "all" | "open" | "done";
type Sort = "due" | "priority" | "newest";

const PRIORITY_RANK: Record<string, number> = {
  URGENT: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

/**
 * My Tasks — every visible task with search, status filters, list scoping
 * and sorting. Filtering happens client-side over the already-authorised set.
 */
export function TaskExplorer({ tasks, scopes, timezone }: ExplorerProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [scope, setScope] = useState<string>("all");
  const [sort, setSort] = useState<Sort>("due");

  const counts = useMemo(
    () => ({
      all: tasks.length,
      open: tasks.filter((t) => t.status === "OPEN").length,
      done: tasks.filter((t) => t.status === "DONE").length,
    }),
    [tasks],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = tasks.filter((t) => {
      if (status === "open" && t.status !== "OPEN") return false;
      if (status === "done" && t.status !== "DONE") return false;
      if (scope !== "all" && t.list.id !== scope) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q) ||
        t.list.name.toLowerCase().includes(q)
      );
    });

    rows = [...rows].sort((a, b) => {
      if (sort === "priority") {
        const diff =
          (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
        if (diff !== 0) return diff;
      }
      if (sort === "newest") {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      // due date: dated before undated, overdue first, then soonest
      if (!a.dueAt && !b.dueAt) return 0;
      if (!a.dueAt) return 1;
      if (!b.dueAt) return -1;
      return a.dueAt.getTime() - b.dueAt.getTime();
    });

    return rows;
  }, [tasks, query, status, scope, sort]);

  const scopeName =
    scope === "all" ? "all lists" : scopes.find((s) => s.id === scope)?.name ?? "";

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              type="search"
              className="input !pl-9"
              placeholder="Search tasks, notes or lists…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search tasks"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </div>

          <select
            className="input !w-auto"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            aria-label="Filter by list"
          >
            <option value="all">All lists</option>
            {scopes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            className="input !w-auto"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            aria-label="Sort tasks"
          >
            <option value="due">Sort: due date</option>
            <option value="priority">Sort: priority</option>
            <option value="newest">Sort: newest</option>
          </select>
        </div>

        <div
          role="group"
          aria-label="Filter by status"
          className="flex flex-wrap items-center gap-2"
        >
          {(
            [
              ["all", "All", counts.all],
              ["open", "Open", counts.open],
              ["done", "Done", counts.done],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatus(key)}
              aria-pressed={status === key}
              className={`chip border transition-colors ${
                status === key
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
              }`}
            >
              {label}
              <span className="opacity-70">{count}</span>
            </button>
          ))}
          {(query || scope !== "all" || status !== "all") && (
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted">
              <Funnel className="size-3.5" aria-hidden />
              Showing {visible.length} of {tasks.length} · {scopeName}
            </span>
          )}
        </div>
      </div>

      {/* Results */}
      {visible.length === 0 ? (
        <EmptyState
          title={
            tasks.length === 0
              ? "No tasks yet"
              : "Nothing matches these filters"
          }
          description={
            tasks.length === 0
              ? "Create a list and add your first task — it will show up here across every view."
              : "Try a different search term, list or status filter."
          }
          action={
            query || scope !== "all" || status !== "all" ? (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setQuery("");
                  setScope("all");
                  setStatus("all");
                }}
              >
                Clear filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <TaskItems items={visible} timezone={timezone} showList />
      )}
      {visible.length > 100 && (
        <p className="text-center text-xs text-muted">
          Showing the first {visible.length} matching tasks.
        </p>
      )}
    </div>
  );
}
