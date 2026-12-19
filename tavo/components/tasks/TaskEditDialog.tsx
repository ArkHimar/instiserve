"use client";

import { useActionState, useEffect } from "react";
import { updateItemAction } from "@/actions/items";
import { toDatetimeLocalValue } from "@/lib/dates";
import { PRIORITIES, type ActionState } from "@/lib/validation";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { DueDateFields } from "@/components/tasks/DueDateFields";
import type { TaskRowItem } from "@/components/tasks/TaskRow";

type Props = {
  open: boolean;
  onClose: () => void;
  item: TaskRowItem;
  timezone: string;
};

/** Edit dialog: title, notes, priority and due date/time. */
export function TaskEditDialog({ open, onClose, item, timezone }: Props) {
  const toast = useToast();
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    updateItemAction,
    null,
  );

  // Split the stored instant into date + time fields (user timezone).
  const dateValue = item.dueAt
    ? toDatetimeLocalValue(item.dueAt, timezone).slice(0, 10)
    : "";
  const timeValue = item.dueAt
    ? toDatetimeLocalValue(item.dueAt, timezone).slice(11)
    : "";

  useEffect(() => {
    if (state?.success) {
      toast.success(state.success);
      onClose();
    } else if (state?.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit task"
      description={item.list.name}
    >
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="itemId" value={item.id} />

        <div>
          <label className="label" htmlFor={`edit-title-${item.id}`}>
            Task
          </label>
          <input
            id={`edit-title-${item.id}`}
            name="title"
            className="input"
            defaultValue={item.title}
            required
            maxLength={300}
            autoComplete="off"
          />
        </div>

        <div>
          <label className="label" htmlFor={`edit-desc-${item.id}`}>
            Notes <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id={`edit-desc-${item.id}`}
            name="description"
            className="input min-h-20 resize-y"
            defaultValue={item.description ?? ""}
            maxLength={2000}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={`edit-priority-${item.id}`}>
              Priority
            </label>
            <select
              id={`edit-priority-${item.id}`}
              name="priority"
              className="input"
              defaultValue={item.priority}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0) + p.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>

          <DueDateFields idPrefix={`edit-${item.id}`} defaultDate={dateValue} defaultTime={timeValue} />
        </div>

        <div className="flex justify-end gap-2.5 pt-1">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
