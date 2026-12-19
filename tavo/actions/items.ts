"use server";

import { requireUser } from "@/lib/auth";
import { dueInputToUtc, INVALID_DATE } from "@/lib/dates";
import {
  clearCompleted,
  createItem,
  deleteItem,
  reorderItems,
  toggleItem,
  updateItem,
} from "@/services/items";
import {
  fieldIssues,
  firstIssue,
  itemSchema,
  type ActionState,
} from "@/lib/validation";
import { errorState, revalidateApp } from "@/lib/action-utils";


/** Composes `dueDate` + optional `dueTime` form fields into one value. */
function composeDue(date: unknown, time: unknown): string {
  const d = typeof date === "string" ? date.trim() : "";
  if (!d) return "";
  const t = typeof time === "string" ? time.trim() : "";
  return t ? `${d}T${t}` : d;
}

export async function createItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const listId = String(formData.get("listId") ?? "");

  const parsed = itemSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    priority: formData.get("priority") ?? "MEDIUM",
    dueAt: composeDue(formData.get("dueDate"), formData.get("dueTime")),
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  const due = dueInputToUtc(parsed.data.dueAt, user.timezone);
  if (due === INVALID_DATE) {
    return { error: "That due date does not exist.", fieldErrors: { dueAt: "That due date does not exist." } };
  }

  try {
    await createItem(user.id, listId, {
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      dueAt: due,
    });
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return { success: "Task added." };
}

export async function updateItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const itemId = String(formData.get("itemId") ?? "");

  const parsed = itemSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    priority: formData.get("priority") ?? "MEDIUM",
    dueAt: composeDue(formData.get("dueDate"), formData.get("dueTime")),
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  const due = dueInputToUtc(parsed.data.dueAt, user.timezone);
  if (due === INVALID_DATE) {
    return { error: "That due date does not exist." };
  }

  try {
    await updateItem(user.id, itemId, {
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      dueAt: due,
    });
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return { success: "Task updated." };
}

/** Optimistic in the UI — flips OPEN ↔ DONE. */
export async function toggleItemAction(itemId: string): Promise<ActionState> {
  const user = await requireUser();

  try {
    await toggleItem(user.id, itemId);
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return { ok: true } as ActionState;
}

export async function deleteItemAction(itemId: string): Promise<ActionState> {
  const user = await requireUser();

  try {
    await deleteItem(user.id, itemId);
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return { success: "Task deleted." };
}

export async function clearCompletedAction(listId: string): Promise<ActionState> {
  const user = await requireUser();

  try {
    const count = await clearCompleted(user.id, listId);
    revalidateApp();
    return {
      success:
        count === 1 ? "1 completed task cleared." : `${count} completed tasks cleared.`,
    };
  } catch (error) {
    return errorState(error);
  }
}

/** Persists drag-and-drop ordering within one status group. */
export async function reorderItemsAction(
  listId: string,
  openIds: string[],
  doneIds: string[],
): Promise<ActionState> {
  const user = await requireUser();

  const valid = (arr: unknown): arr is string[] =>
    Array.isArray(arr) && arr.every((v) => typeof v === "string");
  if (!valid(openIds) || !valid(doneIds)) {
    return { error: "Invalid reorder payload." };
  }

  try {
    await reorderItems(user.id, listId, openIds, doneIds);
  } catch (error) {
    return errorState(error);
  }

  return { ok: true } as ActionState;
}
