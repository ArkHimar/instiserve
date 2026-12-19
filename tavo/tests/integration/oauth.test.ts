import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { authenticate, registerUser, requestPasswordReset } from "@/services/auth";
import { resolveOAuthAccount } from "@/services/oauth";
import { resetDatabase } from "./helpers";

beforeEach(resetDatabase);

const profile = { subject: "1234", email: "person@example.com", name: "Tavo User" };

describe("OAuth accounts", () => {
  it("creates one account and identifies returning users by provider subject", async () => {
    const created = await resolveOAuthAccount("google", profile);
    expect(created).toEqual({ userId: expect.any(String) });
    await expect(resolveOAuthAccount("google", { subject: profile.subject })).resolves.toEqual(created);
    await expect(db.user.count({ where: { email: profile.email } })).resolves.toBe(1);
    await expect(requestPasswordReset(profile.email)).resolves.toEqual({ token: null });
    await expect(authenticate(profile.email, "any-password")).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects email-only matches and supports explicit linking", async () => {
    const user = await registerUser({ ...profile, password: "regular-password" });
    await expect(resolveOAuthAccount("github", profile)).resolves.toEqual({ error: "existing-account" });
    await expect(resolveOAuthAccount("github", { ...profile, email: "other@example.com" }, user))
      .resolves.toEqual({ error: "different-account" });
    await expect(resolveOAuthAccount("github", profile, user)).resolves.toEqual({ userId: user.id });
    await expect(resolveOAuthAccount("github", profile)).resolves.toEqual({ userId: user.id });
    await expect(authenticate(profile.email, "regular-password")).resolves.toMatchObject({ id: user.id });
  });

  it("requires a verified email for registration and keeps the shared judge account password-only", async () => {
    await expect(resolveOAuthAccount("github", { subject: profile.subject }))
      .resolves.toEqual({ error: "email-required" });
    const demo = await registerUser({ name: "Demo", email: "demo@tavo.app", password: "demo-password" });
    const demoProfile = { ...profile, email: demo.email };
    await expect(resolveOAuthAccount("google", demoProfile)).resolves.toEqual({ error: "existing-account" });
    await expect(resolveOAuthAccount("google", demoProfile, demo)).resolves.toEqual({ error: "different-account" });
  });
});
