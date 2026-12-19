import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/authz";
import {
  generateToken,
  hashPassword,
  sha256,
  verifyPassword,
} from "@/lib/auth";
import { SESSION_TTL_DAYS } from "@/lib/auth";

/**
 * Authentication service — pure business logic (no Next.js request APIs),
 * so it can be unit/integration tested directly.
 * Cookie handling happens in the server actions that call these functions.
 */

export type SafeUser = Pick<
  User,
  "id" | "email" | "name" | "timezone" | "createdAt"
>;

function toSafeUser(user: User): SafeUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    timezone: user.timezone,
    createdAt: user.createdAt,
  };
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<SafeUser> {
  const email = input.email.trim().toLowerCase();
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(
      "CONFLICT",
      "An account with this email already exists. Try logging in instead.",
    );
  }

  const passwordHash = await hashPassword(input.password);
  try {
    const user = await db.user.create({
      data: {
        email,
        name: input.name.trim(),
        passwordHash,
        timezone: "UTC",
      },
    });
    return toSafeUser(user);
  } catch (error) {
    // unique-constraint race (two sign-ups with the same email)
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      throw new AppError(
        "CONFLICT",
        "An account with this email already exists. Try logging in instead.",
      );
    }
    throw error;
  }
}

/** Verifies credentials. Never reveals whether the email exists. */
export async function authenticate(
  email: string,
  password: string,
): Promise<SafeUser> {
  const user = await db.user.findUnique({
    where: { email: email.trim().toLowerCase() },
  });
  if (!user?.passwordHash) {
    // run a dummy verify to keep timing similar for unknown emails
    await verifyPassword(
      "$argon2id$v=19$m=19456,t=2,p=1$Y2FubmFiaXNhbGlzdGlj$0000000000000000000000000000000000000000000",
      password,
    ).catch(() => false);
    throw new AppError("UNAUTHORIZED", "Incorrect email or password.");
  }

  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) {
    throw new AppError("UNAUTHORIZED", "Incorrect email or password.");
  }
  return toSafeUser(user);
}

/** Creates a DB session row and returns the RAW token for the cookie. */
export async function startSession(
  userId: string,
  meta?: { userAgent?: string | null; ip?: string | null },
): Promise<string> {
  const raw = generateToken();
  await db.session.create({
    data: {
      tokenHash: sha256(raw),
      userId,
      expiresAt: new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000),
      userAgent: meta?.userAgent?.slice(0, 300) ?? null,
      ip: meta?.ip ?? null,
    },
  });
  return raw;
}

/* ------------------------------------------------------- password reset */

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

/**
 * Starts a password-reset flow.
 * Returns a raw token (only when an account exists) so the caller can build
 * the single-use link. The database only ever stores the token's hash.
 */
export async function requestPasswordReset(email: string): Promise<{
  token: string | null;
}> {
  const user = await db.user.findUnique({
    where: { email: email.trim().toLowerCase() },
  });
  if (!user?.passwordHash) return { token: null };

  const raw = generateToken();
  await db.passwordResetToken.create({
    data: {
      tokenHash: sha256(raw),
      userId: user.id,
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
    },
  });
  return { token: raw };
}

/** Consumes a single-use reset token and sets the new password. */
export async function consumePasswordReset(
  token: string,
  newPassword: string,
): Promise<{ userId: string }> {
  const tokenHash = sha256(token.trim());
  const record = await db.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (
    !record ||
    record.usedAt !== null ||
    record.expiresAt.getTime() <= Date.now()
  ) {
    throw new AppError(
      "VALIDATION",
      "This reset link is invalid or has expired. Request a new one.",
    );
  }

  const passwordHash = await hashPassword(newPassword);
  await db.$transaction([
    db.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    db.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    // logging out every device after a password reset
    db.session.deleteMany({ where: { userId: record.userId } }),
  ]);

  return { userId: record.userId };
}

/** Changes a password after verifying the current one. */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError("NOT_FOUND", "Account not found.");

  const ok = user.passwordHash && await verifyPassword(user.passwordHash, currentPassword);
  if (!ok) {
    throw new AppError("VALIDATION", "Your current password is incorrect.");
  }

  const passwordHash = await hashPassword(newPassword);
  await db.user.update({ where: { id: userId }, data: { passwordHash } });
}
