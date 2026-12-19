import type { TavoList } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError, getListAccess, requireListAccess } from "@/lib/authz";

/**
 * List service — every function takes the acting userId and enforces
 * ownership on the server. A different user's list IDs can never be used to
 * read or mutate their data (IDOR protection).
 */

export type ListInput = {
  name: string;
  description: string | null;
  color: string;
  icon: string;
};

async function nextPosition(userId: string): Promise<number> {
  const last = await db.tavoList.findFirst({
    where: { ownerId: userId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  return (last?.position ?? 0) + 1000;
}

export async function createList(
  userId: string,
  input: ListInput,
): Promise<TavoList> {
  return db.tavoList.create({
    data: {
      ownerId: userId,
      name: input.name,
      description: input.description,
      color: input.color,
      icon: input.icon,
      position: await nextPosition(userId),
    },
  });
}

/** Owner-only: rename / re-describe / recolour a list. */
export async function updateList(
  userId: string,
  listId: string,
  input: ListInput,
): Promise<TavoList> {
  const access = await requireListAccess(listId, userId, "EDIT");
  if (access.role !== "OWNER") {
    throw new AppError(
      "FORBIDDEN",
      "Only the list owner can change list details.",
    );
  }
  return db.tavoList.update({
    where: { id: listId },
    data: {
      name: input.name,
      description: input.description,
      color: input.color,
      icon: input.icon,
    },
  });
}

/** Owner-only: delete a list (items and shares cascade). */
export async function deleteList(userId: string, listId: string): Promise<void> {
  const access = await requireListAccess(listId, userId, "EDIT");
  if (access.role !== "OWNER") {
    throw new AppError("FORBIDDEN", "Only the list owner can delete a list.");
  }
  await db.tavoList.delete({ where: { id: listId } });
}

/**
 * Persists a new ordering for the user's own lists.
 * Unknown or foreign IDs are ignored; missing lists keep their relative order
 * at the end — so a tampered payload can never reorder someone else's data.
 */
export async function reorderLists(
  userId: string,
  orderedIds: string[],
): Promise<void> {
  const own = await db.tavoList.findMany({
    where: { ownerId: userId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });

  const ownIds = own.map((l) => l.id);
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const id of orderedIds) {
    if (ownIds.includes(id) && !seen.has(id)) {
      seen.add(id);
      clean.push(id);
    }
  }
  for (const id of ownIds) {
    if (!seen.has(id)) clean.push(id); // tampered/missing → keep at end
  }

  await db.$transaction(
    clean.map((id, index) =>
      db.tavoList.update({
        where: { id },
        data: { position: (index + 1) * 1000 },
      }),
    ),
  );
}

/** Returns a list only when the user owns it or holds an accepted share. */
export async function getAccessibleList(
  userId: string,
  listId: string,
): Promise<TavoList | null> {
  const access = await getListAccess(listId, userId);
  return access?.list ?? null;
}
