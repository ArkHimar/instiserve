import { describe, expect, it, vi } from "vitest";
import { safeNext } from "@/lib/paths";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";
import {
  itemSchema,
  listSchema,
  loginSchema,
  shareSchema,
  signupSchema,
} from "@/lib/validation";

describe("signupSchema", () => {
  it("accepts a valid signup", () => {
    const parsed = signupSchema.safeParse({
      name: "  Ada Obi ",
      email: "ada@example.com",
      password: "longenough",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.name).toBe("Ada Obi");
  });

  it("rejects empty fields with clear messages", () => {
    const parsed = signupSchema.safeParse({ name: "", email: "", password: "" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const messages = parsed.error.issues.map((i) => i.message);
      expect(messages).toContain("Enter your name.");
      expect(messages).toContain("Email is required.");
      expect(messages).toContain("Password must be at least 8 characters.");
    }
  });

  it("rejects invalid emails and short passwords", () => {
    expect(
      signupSchema.safeParse({ name: "X", email: "not-an-email", password: "longenough" })
        .success,
    ).toBe(false);
    expect(
      signupSchema.safeParse({ name: "X", email: "x@y.co", password: "short" }).success,
    ).toBe(false);
  });
});

describe("loginSchema", () => {
  it("requires both fields", () => {
    const parsed = loginSchema.safeParse({ email: "", password: "" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0].message).toBe("Email is required.");
    }
  });
});

describe("listSchema", () => {
  it("defaults colour/icon and trims", () => {
    const parsed = listSchema.safeParse({ name: "  Groceries  " });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Groceries");
      expect(parsed.data.color).toBe("indigo");
      expect(parsed.data.icon).toBe("list");
    }
  });

  it("requires a name and validates colour", () => {
    expect(listSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(listSchema.safeParse({ name: "ok", color: "neon" }).success).toBe(false);
  });
});

describe("itemSchema", () => {
  it("accepts date-only, datetime and empty due dates", () => {
    for (const dueAt of ["", "2026-12-17", "2026-12-17T14:30"]) {
      expect(itemSchema.safeParse({ title: "Task", dueAt }).success).toBe(true);
    }
  });

  it("rejects nonsense due dates and empty titles", () => {
    expect(itemSchema.safeParse({ title: "Task", dueAt: "soon" }).success).toBe(false);
    expect(itemSchema.safeParse({ title: "  " }).success).toBe(false);
    expect(itemSchema.safeParse({ title: "Task", priority: "ASAP" }).success).toBe(false);
  });
});

describe("shareSchema", () => {
  it("requires a valid email and permission", () => {
    expect(
      shareSchema.safeParse({ email: "a@b.co", permission: "EDIT" }).success,
    ).toBe(true);
    expect(shareSchema.safeParse({ email: "nope", permission: "VIEW" }).success).toBe(
      false,
    );
    expect(shareSchema.safeParse({ email: "a@b.co", permission: "ADMIN" }).success).toBe(
      false,
    );
  });
});

describe("safeNext (open-redirect protection)", () => {
  it("allows in-app paths", () => {
    expect(safeNext("/lists")).toBe("/lists");
    expect(safeNext("/lists/abc?x=1")).toBe("/lists/abc?x=1");
    expect(safeNext("/")).toBe("/");
  });

  it("rejects external and protocol-relative targets", () => {
    expect(safeNext("https://evil.example")).toBeNull();
    expect(safeNext("//evil.example")).toBeNull();
    expect(safeNext("/\\evil.example")).toBeNull();
    expect(safeNext(123)).toBeNull();
    expect(safeNext(undefined)).toBeNull();
    expect(safeNext("/path#frag")).toBeNull();
  });
});

describe("rateLimit", () => {
  it("allows up to the limit then blocks", () => {
    resetRateLimits();
    const key = "test:unit:allow";
    for (let i = 0; i < 5; i++) expect(rateLimit(key, 5, 60_000)).toBe(true);
    expect(rateLimit(key, 5, 60_000)).toBe(false);
    resetRateLimits();
  });

  it("slides the window", () => {
    resetRateLimits();
    vi.useFakeTimers();
    try {
      const key = "test:unit:window";
      expect(rateLimit(key, 2, 1_000)).toBe(true);
      expect(rateLimit(key, 2, 1_000)).toBe(true);
      expect(rateLimit(key, 2, 1_000)).toBe(false);
      vi.advanceTimersByTime(1_100);
      expect(rateLimit(key, 2, 1_000)).toBe(true);
    } finally {
      vi.useRealTimers();
      resetRateLimits();
    }
  });
});
