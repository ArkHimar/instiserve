"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  createList,
  deleteList,
  reorderLists,
  updateList,
} from "@/services/lists";
import {
  fieldIssues,
  firstIssue,
  listSchema,
  type ActionState,
} from "@/lib/validation";
import { errorState, revalidateApp } from "@/lib/action-utils";

export async function createListAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const parsed = listSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    color: formData.get("color") ?? "indigo",
    icon: formData.get("icon") ?? "list",
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  let listId: string;
  try {
    const list = await createList(user.id, parsed.data);
    listId = list.id;
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  redirect(`/lists/${listId}`);
}

export async function updateListAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const listId = String(formData.get("listId") ?? "");

  const parsed = listSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    color: formData.get("color") ?? "indigo",
    icon: formData.get("icon") ?? "list",
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  try {
    await updateList(user.id, listId, parsed.data);
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return { success: "List updated." };
}

/** Destructive — the UI asks for confirmation before calling this. */
export async function deleteListAction(listId: string): Promise<ActionState> {
  const user = await requireUser();

  try {
    await deleteList(user.id, listId);
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  redirect("/lists");
}

/** Persists drag-and-drop ordering of the user's own lists. */
export async function reorderListsAction(orderedIds: string[]): Promise<ActionState> {
  const user = await requireUser();

  if (!Array.isArray(orderedIds) || orderedIds.some((id) => typeof id !== "string")) {
    return { error: "Invalid reorder payload." };
  }

  try {
    await reorderLists(user.id, orderedIds);
  } catch (error) {
    return errorState(error);
  }

  revalidatePath("/lists");
  return { ok: true } as ActionState;
}
