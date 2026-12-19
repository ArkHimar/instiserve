import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hash, verify } from "@node-rs/argon2";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { COOKIE_PATH, safeNext } from "@/lib/paths";

export const SESSION_COOKIE = "tavo_session";
export const SESSION_TTL_DAYS = 30;
const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

export type SessionUser = Pick<
  User,
  "id" | "email" | "name" | "timezone" | "theme" | "weeklyDigest"
> & { sessionId: string; hasPassword: boolean };

/* ----------------------------------------------------------- passwords */

export async function hashPassword(password: string): Promise<string> {
  // Default algorithm is Argon2id (normative recommendation).
  return hash(password, {
    memoryCost: 19_456, // 19 MiB — OWASP recommended minimum
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------- tokens */

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/* ------------------------------------------------------------- cookies */

function secureCookiesEnabled(): boolean {
  // HTTPS-only in production; plain-http local runs can opt out.
  return process.env.NODE_ENV === "production" && process.env.ALLOW_INSECURE !== "1";
}

export async function setSessionCookie(rawToken: string): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, rawToken, {
    path: COOKIE_PATH,
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookiesEnabled(),
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/* ------------------------------------------------------------- sessions */

export async function createSession(
  userId: string,
  meta?: { userAgent?: string | null; ip?: string | null },
): Promise<string> {
  const raw = generateToken();
  await db.session.create({
    data: {
      tokenHash: sha256(raw),
      userId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      userAgent: meta?.userAgent?.slice(0, 300) ?? null,
      ip: meta?.ip ?? null,
    },
  });
  return raw;
}

/** Reads the signed-in user from the session cookie (server-side). */
export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: sha256(raw) },
    include: { user: true },
  });
  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  const { user } = session;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    timezone: user.timezone,
    theme: user.theme,
    weeklyDigest: user.weeklyDigest,
    sessionId: session.id,
    hasPassword: Boolean(user.passwordHash),
  };
}

/**
 * Requires a signed-in user for protected pages.
 * Signed-out visitors are sent to the login page.
 */
export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (user) return user;

  const next = nextPath ?? (await currentPath());
  const qs = safeNext(next) ? `?next=${encodeURIComponent(safeNext(next)!)}` : "";
  redirect(`/login${qs}`);
}

async function currentPath(): Promise<string> {
  // best-effort: full URL for the `?next=` target (without origin)
  try {
    const h = await headers();
    const url = h.get("x-url") ?? h.get("x-invoke-path") ?? "";
    if (url.startsWith("/")) return url;
  } catch {
    /* not available */
  }
  return "/";
}

/* -------------------------------------------------------- request meta */

export async function requestMeta(): Promise<{
  ip: string | null;
  userAgent: string | null;
}> {
  try {
    const h = await headers();
    const fwd = h.get("x-forwarded-for");
    const ip = fwd?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null;
    return { ip, userAgent: h.get("user-agent") };
  } catch {
    return { ip: null, userAgent: null };
  }
}

/** Destroys the caller's current session (cookie + database row). */
export async function destroyCurrentSession(): Promise<void> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (raw) {
    await db.session
      .deleteMany({ where: { tokenHash: sha256(raw) } })
      .catch(() => undefined);
  }
  jar.delete(SESSION_COOKIE);
}

/** Destroys every session for a user (password change / reset). */
export async function destroyAllSessionsExcept(
  userId: string,
  keepSessionId?: string,
): Promise<void> {
  await db.session.deleteMany({
    where: {
      userId,
      ...(keepSessionId ? { id: { not: keepSessionId } } : {}),
    },
  });
}
