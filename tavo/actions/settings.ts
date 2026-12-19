"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  clearSessionCookie,
  destroyAllSessionsExcept,
  getSessionUser,
  requestMeta,
} from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { authenticate } from "@/services/auth";
import {
  deleteAccountSchema,
  fieldIssues,
  firstIssue,
  profileSchema,
  type ActionState,
} from "@/lib/validation";
import { errorState, revalidateApp } from "@/lib/action-utils";

export async function updateProfileAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    timezone: formData.get("timezone"),
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  try {
    await db.user.update({
      where: { id: user.id },
      data: { name: parsed.data.name, timezone: parsed.data.timezone },
    });
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return { success: "Profile saved. Dates now follow your timezone." };
}

/** Weekly progress digest preference (email delivery requires SMTP — see README). */
export async function setDigestAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const enabled = formData.get("weeklyDigest") === "on";
  try {
    await db.user.update({
      where: { id: user.id },
      data: { weeklyDigest: enabled },
    });
  } catch (error) {
    return errorState(error);
  }

  revalidateApp();
  return {
    success: enabled
      ? "Weekly progress digest enabled."
      : "Weekly progress digest disabled.",
  };
}

export async function deleteAccountAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const meta = await requestMeta();
  if (!rateLimit(`delete:${meta.ip ?? "unknown"}`, 5, 60 * 60 * 1000)) {
    return { error: "Too many attempts. Try again later." };
  }

  const parsed = deleteAccountSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  if (parsed.data.email.toLowerCase() !== user.email.toLowerCase()) {
    return {
      error: "Type your account email exactly to confirm deletion.",
      fieldErrors: { email: "This does not match your account email." },
    };
  }

  try {
    // Verifies the password one last time before cascading every record.
    await authenticate(user.email, parsed.data.password);
    await db.user.delete({ where: { id: user.id } });
  } catch (error) {
    return errorState(error);
  }

  await destroyAllSessionsExcept(user.id);
  await clearSessionCookie();
  redirect("/login?deleted=1");
}
