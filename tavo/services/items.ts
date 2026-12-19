import type { TavoItem } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError, getItemAccess, requireListAccess } from "@/lib/authz";

/**
 * Task (item) service — every mutation requires EDIT access to the parent
 * list, verified on the server against the acting userId.
 */

export type ItemInput = {
  title: string;
  description: string | null;
  priority: string;
  dueAt: Date | null;
};

export async function createItem(
  userId: string,
  listId: string,
  input: ItemInput,
): Promise<TavoItem> {
  await requireListAccess(listId, userId, "EDIT");

  const last = await db.tavoItem.findFirst({
    where: { listId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  return db.tavoItem.create({
    data: {
      listId,
      userId,
      title: input.title,
      description: input.description,
      priority: input.priority,
      dueAt: input.dueAt,
      position: (last?.position ?? 0) + 1000,
    },
  });
}

export async function updateItem(
  userId: string,
  itemId: string,
  input: ItemInput,
): Promise<TavoItem> {
  const { item } = await getItemAccess(itemId, userId, "EDIT");
  return db.tavoItem.update({
    where: { id: item.id },
    data: {
      title: input.title,
      description: input.description,
      priority: input.priority,
      dueAt: input.dueAt,
    },
  });
}

/** Flips OPEN ↔ DONE and keeps completion history. */
export async function toggleItem(
  userId: string,
  itemId: string,
): Promise<TavoItem> {
  const { item } = await getItemAccess(itemId, userId, "EDIT");
  const completing = item.status === "OPEN";
  return db.tavoItem.update({
    where: { id: item.id },
    data: {
      status: completing ? "DONE" : "OPEN",
      completedAt: completing ? new Date() : null,
    },
  });
}

/** Explicit completion control (used by the edit dialog and tests). */
export async function setItemStatus(
  userId: string,
  itemId: string,
  done: boolean,
): Promise<TavoItem> {
  const { item } = await getItemAccess(itemId, userId, "EDIT");
  if ((item.status === "DONE") === done) return item;
  return db.tavoItem.update({
    where: { id: item.id },
    data: { status: done ? "DONE" : "OPEN", completedAt: done ? new Date() : null },
  });
}

export async function deleteItem(userId: string, itemId: string): Promise<void> {
  const { item } = await getItemAccess(itemId, userId, "EDIT");
  await db.tavoItem.delete({ where: { id: item.id } });
}

/** Removes every completed task in a list (confirmed by the user in the UI). */
export async function clearCompleted(
  userId: string,
  listId: string,
): Promise<number> {
  await requireListAccess(listId, userId, "EDIT");
  const result = await db.tavoItem.deleteMany({
    where: { listId, status: "DONE" },
  });
  return result.count;
}

/**
 * Persists a new ordering for a list's items.
 * `openIds` and `doneIds` must together be an exact partition of the list's
 * items; anything else is rejected, and foreign IDs can never be moved.
 */
export async function reorderItems(
  userId: string,
  listId: string,
  openIds: string[],
  doneIds: string[],
): Promise<void> {
  await requireListAccess(listId, userId, "EDIT");

  const items = await db.tavoItem.findMany({
    where: { listId },
    select: { id: true, status: true },
  });
  const allIds = new Set(items.map((i) => i.id));

  const cleanGroup = (ids: string[], status: string): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const id of ids) {
      if (allIds.has(id) && !seen.has(id)) {
        const item = items.find((i) => i.id === id)!;
        if (item.status === status) {
          seen.add(id);
          out.push(id);
        }
      }
    }
    return out;
  };

  const open = cleanGroup(openIds, "OPEN");
  const done = cleanGroup(doneIds, "DONE");
  const covered = new Set([...open, ...done]);

  if (covered.size !== items.length) {
    throw new AppError(
      "VALIDATION",
      "Reorder payload did not match this list — nothing was changed.",
    );
  }

  const operations = [
    ...open.map((id, index) =>
      db.tavoItem.update({
        where: { id },
        data: { position: (index + 1) * 1000 },
      }),
    ),
    ...done.map((id, index) =>
      db.tavoItem.update({
        where: { id },
        data: { position: (index + 1) * 1000 },
      }),
    ),
  ];
  await db.$transaction(operations);
}
