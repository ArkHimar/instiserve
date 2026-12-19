import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { OAuthIdentity, OAuthProvider } from "@/lib/oauth";

export type OAuthAccountResult =
  | { userId: string }
  | { error: "email-required" | "existing-account" | "different-account" };

export function isDemoEmail(email: string): boolean {
  return email === "demo@tavo.app" || email === "casey@tavo.app";
}

export async function resolveOAuthAccount(
  provider: OAuthProvider,
  identity: OAuthIdentity,
  linkToUser?: { id: string; email: string },
): Promise<OAuthAccountResult> {
  const key = { provider, subject: identity.subject };
  const findAccount = () => db.oAuthAccount.findUnique({
    where: { provider_subject: key },
    select: { userId: true },
  });
  const account = await findAccount();
  if (account) {
    return !linkToUser || account.userId === linkToUser.id
      ? account
      : { error: "different-account" };
  }

  const email = identity.email?.trim().toLowerCase();
  if (!email) return { error: "email-required" };
  if (linkToUser ? email !== linkToUser.email || isDemoEmail(email) : isDemoEmail(email)) {
    return { error: linkToUser ? "different-account" : "existing-account" };
  }

  try {
    if (linkToUser) {
      return await db.oAuthAccount.create({
        data: { ...key, userId: linkToUser.id },
        select: { userId: true },
      });
    }

    // The user and provider identity are created atomically. A matching email
    // never grants access to an existing account.
    const user = await db.user.create({
      data: {
        email,
        name: identity.name?.trim().slice(0, 100) || null,
        oauthAccounts: { create: key },
      },
      select: { id: true },
    });
    return { userId: user.id };
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
      throw error;
    }
    const concurrentAccount = await findAccount();
    if (concurrentAccount && (!linkToUser || concurrentAccount.userId === linkToUser.id)) {
      return concurrentAccount;
    }
    return { error: linkToUser ? "different-account" : "existing-account" };
  }
}
