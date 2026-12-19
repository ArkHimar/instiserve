"use server";

import { requireUser } from "@/lib/auth";
import {
  acceptShare,
  declineShare,
  inviteToShare,
  revokeShare,
  setSharePermission,
} from "@/services/shares";
import {
  fieldIssues,
  firstIssue,
  shareSchema,
  type ActionState,
} from "@/lib/validation";
import { errorState, revalidateApp } from "@/lib/action-utils";

/** Owner: invite another account by email with VIEW or EDIT permission. */
export async function shareListAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const listId = String(formData.get("listId") ?? "");

  const parsed = shareSchema.safeParse({
    email: formData.get("email"),
    permission: formData.get("permission") ?? "VIEW",
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  try {
    const { share, created } = await inviteToShare(user.id, listId, parsed.data);
    revalidateApp();
    return {
      success: created
        ? `Invitation sent to ${share.user.email} (${share.permission === "EDIT" ? "can edit" : "view only"}).`
        : `Invitation for ${share.user.email} updated to ${
            share.permission === "EDIT" ? "can edit" : "view only"
          }.`,
    };
  } catch (error) {
    return errorState(error);
  }
}

export async function setSharePermissionAction(
  shareId: string,
  permission: "VIEW" | "EDIT",
): Promise<ActionState> {
  const user = await requireUser();

  try {
    await setSharePermission(user.id, shareId, permission);
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return { success: "Permission updated." };
}

export async function revokeShareAction(shareId: string): Promise<ActionState> {
  const user = await requireUser();

  try {
    await revokeShare(user.id, shareId);
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return { success: "Access revoked." };
}

/** Invitee: accept an invitation addressed to them. */
export async function acceptShareAction(shareId: string): Promise<ActionState> {
  const user = await requireUser();

  try {
    await acceptShare(user.id, shareId);
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return { success: "Invitation accepted — the list is now in Shared with me." };
}

/** Invitee: decline an invitation addressed to them. */
export async function declineShareAction(shareId: string): Promise<ActionState> {
  const user = await requireUser();

  try {
    await declineShare(user.id, shareId);
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return { success: "Invitation declined." };
}
