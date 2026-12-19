"use server";

import { redirect } from "next/navigation";
import { AppError } from "@/lib/authz";
import {
  clearSessionCookie,
  destroyAllSessionsExcept,
  destroyCurrentSession,
  getSessionUser,
  requestMeta,
  setSessionCookie,
} from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { appPath, basePath, safeNext } from "@/lib/paths";
import { sendPasswordResetEmail } from "@/lib/email";
import {
  authenticate,
  changePassword,
  consumePasswordReset,
  registerUser,
  requestPasswordReset,
  startSession,
} from "@/services/auth";
import {
  changePasswordSchema,
  forgotSchema,
  loginSchema,
  resetSchema,
  signupSchema,
  fieldIssues,
  firstIssue,
  type ActionState,
} from "@/lib/validation";
import { errorState } from "@/lib/action-utils";

/* --------------------------------------------------------------- sign up */

export async function signupAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const meta = await requestMeta();
  const ip = meta.ip ?? "unknown";
  if (!rateLimit(`signup:${ip}`, 10, 60 * 60 * 1000)) {
    return {
      error: "Too many sign-up attempts from this device. Try again in an hour.",
    };
  }

  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  let userId: string;
  try {
    const user = await registerUser(parsed.data);
    userId = user.id;
  } catch (error) {
    return errorState(error);
  }

  const token = await startSession(userId, meta);
  await setSessionCookie(token);
  redirect(safeNext(formData.get("next")) ?? "/");
}

/* ----------------------------------------------------------------- login */

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const meta = await requestMeta();
  const ip = meta.ip ?? "unknown";
  const emailRaw = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!rateLimit(`login:${ip}:${emailRaw}`, 10, 15 * 60 * 1000)) {
    return {
      error: "Too many sign-in attempts. Wait a few minutes and try again.",
    };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  let userId: string;
  try {
    const user = await authenticate(parsed.data.email, parsed.data.password);
    userId = user.id;
  } catch (error) {
    if (error instanceof AppError && error.code === "UNAUTHORIZED") {
      return { error: "Incorrect email or password." };
    }
    return errorState(error);
  }

  const token = await startSession(userId, meta);
  await setSessionCookie(token);
  redirect(safeNext(formData.get("next")) ?? "/");
}

/* ---------------------------------------------------------------- logout */

export async function logoutAction(): Promise<void> {
  await destroyCurrentSession();
  redirect("/login");
}

/* ------------------------------------------------------ password recovery */

export async function forgotPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const meta = await requestMeta();
  const ip = meta.ip ?? "unknown";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!rateLimit(`forgot:${ip}:${email}`, 5, 60 * 60 * 1000)) {
    return { error: "Too many reset requests. Try again in an hour." };
  }

  const parsed = forgotSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  try {
    const { token } = await requestPasswordReset(parsed.data.email);
    if (token) {
      const configuredBase = process.env.APP_URL?.replace(/\/$/, "") ?? "";
      const prefix = basePath();
      const origin = prefix && configuredBase.endsWith(prefix)
        ? configuredBase.slice(0, -prefix.length)
        : configuredBase;
      const link = `${origin}${appPath(
        `/reset-password?token=${encodeURIComponent(token)}`,
      )}`;
      await sendPasswordResetEmail(parsed.data.email, link);

      // Development convenience: show the link without a mail server.
      if (process.env.NODE_ENV !== "production") {
        return {
          success:
            "If an account exists for that email, a reset link has been created. (Development mode: open the link below.)",
          devLink: link,
        };
      }
    }
    // Same message whether or not the account exists (no enumeration).
    return {
      success:
        "If an account exists for that email, a password reset link has been sent. The link is valid for 1 hour.",
    };
  } catch (error) {
    return errorState(error);
  }
}

export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  try {
    await consumePasswordReset(parsed.data.token, parsed.data.password);
  } catch (error) {
    return errorState(error);
  }

  // Every existing session was revoked together with the password change.
  await clearSessionCookie();
  redirect("/login?reset=done");
}

/* ------------------------------------------------------- change password */

export async function changePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const parsed = changePasswordSchema.safeParse({
    current: formData.get("current"),
    next: formData.get("next"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    return {
      error: firstIssue(parsed.error),
      fieldErrors: fieldIssues(parsed.error),
    };
  }

  try {
    await changePassword(user!.id, parsed.data.current, parsed.data.next);
    // Keep this browser signed in; revoke every other session.
    await destroyAllSessionsExcept(user!.id, user!.sessionId);
  } catch (error) {
    return errorState(error);
  }

  return { success: "Password updated. Other devices have been signed out." };
}
