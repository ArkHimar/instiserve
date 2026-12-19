import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/authz";
import { sha256 } from "@/lib/auth";
import {
  authenticate,
  changePassword,
  consumePasswordReset,
  registerUser,
  requestPasswordReset,
  startSession,
} from "@/services/auth";
import { resetDatabase } from "../integration/helpers";

beforeEach(async () => {
  await resetDatabase();
});

describe("registration", () => {
  it("creates a user with an Argon2id hash (never plaintext)", async () => {
    const user = await registerUser({
      name: "Ada",
      email: "  Ada@Example.COM ",
      password: "correct horse battery",
    });
    expect(user.email).toBe("ada@example.com");

    const row = await db.user.findUnique({ where: { id: user.id } });
    expect(row).not.toBeNull();
    expect(row!.passwordHash).toMatch(/^\$argon2id\$/);
    expect(row!.passwordHash).not.toContain("correct horse battery");
  });

  it("rejects duplicate accounts with a clear message", async () => {
    await registerUser({ name: "A", email: "dup@example.com", password: "password123" });
    await expect(
      registerUser({ name: "B", email: "dup@example.com", password: "password456" }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringContaining("already exists"),
    });
  });
});

describe("authentication", () => {
  beforeEach(async () => {
    await registerUser({
      name: "Ada",
      email: "ada@example.com",
      password: "correct horse battery",
    });
  });

  it("accepts the right password", async () => {
    const user = await authenticate("ada@example.com", "correct horse battery");
    expect(user.email).toBe("ada@example.com");
  });

  it("normalises email case", async () => {
    const user = await authenticate("ADA@example.com", "correct horse battery");
    expect(user.email).toBe("ada@example.com");
  });

  it("rejects wrong passwords without revealing whether the email exists", async () => {
    await expect(authenticate("ada@example.com", "wrong-password")).rejects.toMatchObject(
      { code: "UNAUTHORIZED", message: "Incorrect email or password." },
    );
    await expect(
      authenticate("ghost@example.com", "whatever"),
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: "Incorrect email or password.",
    });
  });
});

describe("sessions", () => {
  it("stores only a hash of the session token", async () => {
    const user = await registerUser({
      name: "Ada",
      email: "ada@example.com",
      password: "password123",
    });
    const raw = await startSession(user.id, { userAgent: "vitest", ip: "127.0.0.1" });

    const session = await db.session.findFirst({ where: { userId: user.id } });
    expect(session).not.toBeNull();
    expect(session!.tokenHash).toBe(sha256(raw));
    expect(session!.tokenHash).not.toBe(raw);
    expect(session!.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });
});

describe("password reset flow", () => {
  beforeEach(async () => {
    await registerUser({
      name: "Ada",
      email: "ada@example.com",
      password: "original-pass",
    });
  });

  it("resets with a single-use token, revokes sessions, and invalidates the token", async () => {
    const { token } = await requestPasswordReset("ada@example.com");
    expect(token).toBeTruthy();

    const user = await db.user.findUnique({ where: { email: "ada@example.com" } });
    await startSession(user!.id);

    const { userId } = await consumePasswordReset(token!, "brand-new-pass");
    expect(userId).toBe(user!.id);

    // new password works, old one does not
    await expect(authenticate("ada@example.com", "brand-new-pass")).resolves.toBeTruthy();
    await expect(authenticate("ada@example.com", "original-pass")).rejects.toBeInstanceOf(
      AppError,
    );

    // every session was revoked
    expect(await db.session.count({ where: { userId: user!.id } })).toBe(0);

    // token cannot be replayed
    await expect(
      consumePasswordReset(token!, "another-pass"),
    ).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("returns null token for unknown emails (no enumeration)", async () => {
    const result = await requestPasswordReset("ghost@example.com");
    expect(result.token).toBeNull();
  });

  it("rejects expired tokens", async () => {
    const { token } = await requestPasswordReset("ada@example.com");
    await db.passwordResetToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(consumePasswordReset(token!, "newpass123")).rejects.toMatchObject({
      code: "VALIDATION",
    });
  });
});

describe("changePassword", () => {
  it("requires the correct current password", async () => {
    const user = await registerUser({
      name: "Ada",
      email: "ada@example.com",
      password: "current-pass1",
    });

    await expect(
      changePassword(user.id, "not-the-password", "next-pass-123"),
    ).rejects.toMatchObject({ code: "VALIDATION" });

    await changePassword(user.id, "current-pass1", "next-pass-123");
    await expect(authenticate("ada@example.com", "next-pass-123")).resolves.toBeTruthy();
    await expect(authenticate("ada@example.com", "current-pass1")).rejects.toThrow();
  });
});
