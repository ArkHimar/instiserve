"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlarmClock, Calendar, Check, Pencil, Trash } from "lucide-react";
import { deleteItemAction, toggleItemAction } from "@/actions/items";
import { dueLabel, relativeLabel, safeTimezone } from "@/lib/dates";
import { colorStyles, priorityStyles } from "@/components/lists/listMeta";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { TaskEditDialog } from "@/components/tasks/TaskEditDialog";

export type TaskRowItem = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueAt: Date | null;
  completedAt: Date | null;
  list: { id: string; name: string; color: string };
  canEdit: boolean;
};

type TaskRowProps = {
  item: TaskRowItem;
  timezone: string;
  /** Show the parent list badge (used in cross-list views). */
  showList?: boolean;
  showPriority?: boolean;
  /** Slot for a drag handle (rendered before the checkbox). */
  handle?: React.ReactNode;
  /** Ref + style for drag-and-drop transforms (applied to the <li>). */
  liRef?: React.Ref<HTMLLIElement>;
  liStyle?: React.CSSProperties;
};

const dueToneClasses: Record<string, string> = {
  overdue: "text-danger",
  today: "text-warn",
  "due-soon": "text-ink-soft",
  later: "text-muted",
  none: "text-muted",
};

export function TaskRow({
  item,
  timezone,
  showList = false,
  showPriority = true,
  handle,
  liRef,
  liStyle,
}: TaskRowProps) {
  const router = useRouter();
  const toast = useToast();
  const tz = safeTimezone(timezone);
  const [pending, startTransition] = useTransition();

  const done = item.status === "DONE";
  const [optimisticDone, setOptimisticDone] = useState(done);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Reconcile with the server truth during render (no effect needed).
  const [prevDone, setPrevDone] = useState(done);
  if (prevDone !== done) {
    setPrevDone(done);
    setOptimisticDone(done);
  }

  const due = dueLabel(item.dueAt, tz);
  const priority = priorityStyles(item.priority);
  const listStyle = colorStyles(item.list.color);

  const handleToggle = () => {
    if (!item.canEdit || pending) return;
    const next = !optimisticDone;
    setOptimisticDone(next);
    startTransition(async () => {
      const res = await toggleItemAction(item.id);
      if (res?.error) {
        setOptimisticDone(!next);
        toast.error(res.error);
        return;
      }
      router.refresh();
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const res = await deleteItemAction(item.id);
      setConfirmDelete(false);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Task deleted.");
      router.refresh();
    });
  };

  return (
    <>
      <li
        ref={liRef}
        style={liStyle}
        className={`group relative flex items-start gap-3 rounded-xl border bg-surface px-3 py-2.5 transition-colors sm:px-3.5 ${
          optimisticDone
            ? "border-line/70 opacity-75"
            : "border-line hover:border-line-strong"
        } ${pending ? "pointer-events-none opacity-70" : ""}`}
      >
        {handle}

        {/* Completion toggle */}
        <label className="checkbox-hit mt-0.5 shrink-0 cursor-pointer">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={optimisticDone}
            disabled={!item.canEdit}
            onChange={handleToggle}
            aria-label={
              optimisticDone
                ? `Mark "${item.title}" as not done`
                : `Mark "${item.title}" as done`
            }
          />
          <span className="checkbox-box">
            <Check className="size-3 text-white" strokeWidth={3} aria-hidden />
          </span>
        </label>

        {/* Body */}
        <div className="min-w-0 flex-1">
          <p
            className={`text-sm leading-snug break-words ${
              optimisticDone
                ? "text-muted line-through decoration-muted/60"
                : "font-medium text-ink"
            }`}
          >
            {item.title}
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {showList && (
              <Link
                href={`/lists/${item.list.id}`}
                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-semibold ${listStyle.chip}`}
              >
                <span
                  className={`size-1.5 rounded-full ${listStyle.dot}`}
                  aria-hidden
                />
                {item.list.name}
              </Link>
            )}

            {showPriority && item.priority !== "MEDIUM" && !optimisticDone && (
              <span className={`chip ${priority.chip}`}>{priority.label}</span>
            )}

            {optimisticDone && item.completedAt ? (
              <span className="inline-flex items-center gap-1 text-success">
                <Check className="size-3" aria-hidden />
                Done {relativeLabel(item.completedAt)}
              </span>
            ) : item.dueAt ? (
              <span
                className={`inline-flex items-center gap-1 font-medium ${dueToneClasses[due.tone] ?? "text-muted"}`}
              >
                {due.isOverdue ? (
                  <AlarmClock className="size-3.5" aria-hidden />
                ) : (
                  <Calendar className="size-3.5" aria-hidden />
                )}
                {due.label}
                {due.isOverdue ? <span className="sr-only">(overdue)</span> : null}
              </span>
            ) : null}
          </div>
        </div>

        {/* Actions */}
        {item.canEdit && (
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="btn-icon btn"
              aria-label={`Edit "${item.title}"`}
              title="Edit task"
            >
              <Pencil className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="btn-icon btn hover:!text-danger"
              aria-label={`Delete "${item.title}"`}
              title="Delete task"
            >
              <Trash className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </li>

      <TaskEditDialog
        open={editing}
        onClose={() => setEditing(false)}
        item={item}
        timezone={tz}
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Delete this task?"
        body={
          <>
            <span className="font-medium text-ink">{item.title}</span> will be
            permanently removed. This cannot be undone.
          </>
        }
        confirmLabel="Delete task"
      />
    </>
  );
}
