import type { TavoItem, TavoList } from "@prisma/client";
import { db } from "@/lib/db";

/* --------------------------------------------------------------- errors */

export type AppErrorCode =
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "VALIDATION"
  | "CONFLICT"
  | "UNAUTHORIZED"
  | "RATE_LIMITED";

export class AppError extends Error {
  constructor(
    public code: AppErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

/* -------------------------------------------------------------- access */

export type ListAccess = {
  list: TavoList;
  role: "OWNER" | "COLLABORATOR";
  permission: "VIEW" | "EDIT";
};

export const canEditTasks = (access: ListAccess): boolean =>
  access.permission === "EDIT";

export const canManageList = (access: ListAccess): boolean =>
  access.role === "OWNER";

/**
 * Resolves a user's access to a list.
 * Returns null when the list does not exist OR the user has no (accepted)
 * share — callers must treat both as "not found" so list IDs cannot be
 * enumerated across accounts (IDOR protection).
 */
export async function getListAccess(
  listId: string,
  userId: string,
): Promise<ListAccess | null> {
  const list = await db.tavoList.findUnique({
    where: { id: listId },
    include: {
      shares: {
        where: { userId, acceptedAt: { not: null } },
        select: { permission: true },
        take: 1,
      },
    },
  });
  if (!list) return null;

  if (list.ownerId === userId) {
    return { list, role: "OWNER", permission: "EDIT" };
  }

  const share = list.shares[0];
  if (!share) return null;

  return {
    list,
    role: "COLLABORATOR",
    permission: share.permission === "EDIT" ? "EDIT" : "VIEW",
  };
}

/**
 * Like getListAccess but throws a uniform NOT_FOUND when there is no access,
 * so callers can return a safe error to the client.
 */
export async function requireListAccess(
  listId: string,
  userId: string,
  need: "VIEW" | "EDIT",
): Promise<ListAccess> {
  const access = await getListAccess(listId, userId);
  if (!access) {
    throw new AppError("NOT_FOUND", "List not found.");
  }
  if (need === "EDIT" && access.permission !== "EDIT") {
    throw new AppError("FORBIDDEN", "You have view-only access to this list.");
  }
  return access;
}

export async function getItemAccess(
  itemId: string,
  userId: string,
  need: "VIEW" | "EDIT",
): Promise<{ access: ListAccess; item: TavoItem }> {
  const item = await db.tavoItem.findUnique({ where: { id: itemId } });
  if (!item) throw new AppError("NOT_FOUND", "Task not found.");
  const access = await requireListAccess(item.listId, userId, need);
  return { access, item };
}

/* ------------------------------------------------------- share policies */

export type SharePermission = "VIEW" | "EDIT";

export function isSharePermission(value: unknown): value is SharePermission {
  return value === "VIEW" || value === "EDIT";
}
