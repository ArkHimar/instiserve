import type { ListShare } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError, requireListAccess } from "@/lib/authz";

/**
 * Sharing service — owner-managed invitations with VIEW / EDIT permissions.
 * Invitations grant access only once the invitee accepts them, and every
 * permission change is authorised against the acting userId on the server.
 */

export type ShareWithUser = ListShare & {
  user: { id: string; email: string; name: string | null };
};

export async function inviteToShare(
  userId: string,
  listId: string,
  input: { email: string; permission: "VIEW" | "EDIT" },
): Promise<{ share: ShareWithUser; created: boolean }> {
  const access = await requireListAccess(listId, userId, "EDIT");
  if (access.role !== "OWNER") {
    throw new AppError("FORBIDDEN", "Only the list owner can manage sharing.");
  }

  const email = input.email.trim().toLowerCase();
  const invitee = await db.user.findUnique({ where: { email } });
  if (!invitee) {
    throw new AppError(
      "NOT_FOUND",
      "No Tavo account uses that email. Ask them to sign up first, then invite again.",
    );
  }
  if (invitee.id === userId) {
    throw new AppError("CONFLICT", "You already own this list.");
  }

  const existing = await db.listShare.findUnique({
    where: { listId_userId: { listId, userId: invitee.id } },
  });

  if (existing) {
    if (existing.acceptedAt) {
      throw new AppError(
        "CONFLICT",
        `${invitee.email} already has access to this list.`,
      );
    }
    // refresh permission on a still-pending invite
    const updated = await db.listShare.update({
      where: { id: existing.id },
      data: { permission: input.permission },
      include: { user: { select: { id: true, email: true, name: true } } },
    });
    return { share: updated, created: false };
  }

  const share = await db.listShare.create({
    data: { listId, userId: invitee.id, permission: input.permission },
    include: { user: { select: { id: true, email: true, name: true } } },
  });
  return { share, created: true };
}

/** Owner-only: change an invitee's permission. */
export async function setSharePermission(
  userId: string,
  shareId: string,
  permission: "VIEW" | "EDIT",
): Promise<ShareWithUser> {
  const share = await db.listShare.findUnique({ where: { id: shareId } });
  if (!share) throw new AppError("NOT_FOUND", "Invitation not found.");

  const access = await requireListAccess(share.listId, userId, "EDIT");
  if (access.role !== "OWNER") {
    throw new AppError("FORBIDDEN", "Only the list owner can manage sharing.");
  }

  return db.listShare.update({
    where: { id: shareId },
    data: { permission },
    include: { user: { select: { id: true, email: true, name: true } } },
  });
}

/** Owner-only: revoke (or withdraw a pending invite). */
export async function revokeShare(userId: string, shareId: string): Promise<void> {
  const share = await db.listShare.findUnique({ where: { id: shareId } });
  if (!share) throw new AppError("NOT_FOUND", "Invitation not found.");

  const access = await requireListAccess(share.listId, userId, "EDIT");
  if (access.role !== "OWNER") {
    throw new AppError("FORBIDDEN", "Only the list owner can manage sharing.");
  }

  await db.listShare.delete({ where: { id: shareId } });
}

/** Invitee: accept an invitation addressed to them. */
export async function acceptShare(
  userId: string,
  shareId: string,
): Promise<ListShare> {
  const share = await db.listShare.findUnique({ where: { id: shareId } });
  if (!share || share.userId !== userId) {
    throw new AppError("NOT_FOUND", "Invitation not found.");
  }
  if (share.acceptedAt) return share;
  return db.listShare.update({
    where: { id: shareId },
    data: { acceptedAt: new Date() },
  });
}

/** Invitee: decline an invitation addressed to them. */
export async function declineShare(
  userId: string,
  shareId: string,
): Promise<void> {
  const share = await db.listShare.findUnique({ where: { id: shareId } });
  if (!share || share.userId !== userId) {
    throw new AppError("NOT_FOUND", "Invitation not found.");
  }
  await db.listShare.delete({ where: { id: shareId } });
}
