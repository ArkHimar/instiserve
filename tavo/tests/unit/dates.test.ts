import { describe, expect, it } from "vitest";
import {
  dueInputToUtc,
  dueLabel,
  INVALID_DATE,
  safeTimezone,
  startOfWeekInTz,
  ymdInTz,
  zonedToUtc,
} from "@/lib/dates";

describe("zonedToUtc", () => {
  it("converts Lagos wall time (UTC+1, no DST)", () => {
    // 2026-06-15 17:00 in Africa/Lagos === 16:00 UTC
    const date = zonedToUtc(2026, 6, 15, 17, 0, 0, "Africa/Lagos");
    expect(date.toISOString()).toBe("2026-06-15T16:00:00.000Z");
  });

  it("handles New York in winter (EST = UTC-5)", () => {
    const date = zonedToUtc(2026, 1, 15, 12, 0, 0, "America/New_York");
    expect(date.toISOString()).toBe("2026-01-15T17:00:00.000Z");
  });

  it("handles New York in summer (EDT = UTC-4) — DST correct", () => {
    const date = zonedToUtc(2026, 7, 15, 12, 0, 0, "America/New_York");
    expect(date.toISOString()).toBe("2026-07-15T16:00:00.000Z");
  });

  it("handles midnight boundaries", () => {
    const date = zonedToUtc(2026, 12, 17, 0, 0, 0, "Africa/Lagos");
    expect(date.toISOString()).toBe("2026-12-16T23:00:00.000Z");
  });
});

describe("ymdInTz", () => {
  it("rolls the calendar day at the right instant", () => {
    // 23:30 UTC on the 16th is already 00:30 on the 17th in Lagos
    const instant = new Date("2026-12-16T23:30:00.000Z");
    expect(ymdInTz(instant, "Africa/Lagos")).toBe("2026-12-17");
    expect(ymdInTz(instant, "UTC")).toBe("2026-12-16");
    // Los Angeles is still on the 16th (UTC-8)
    expect(ymdInTz(instant, "America/Los_Angeles")).toBe("2026-12-16");
  });

  it("falls back safely for invalid timezones", () => {
    expect(safeTimezone("Not/AZone")).toBe("UTC");
    expect(safeTimezone(null)).toBe("UTC");
    expect(ymdInTz(new Date("2026-12-16T23:30:00.000Z"), safeTimezone("!!"))).toBe(
      "2026-12-16",
    );
  });
});

describe("dueInputToUtc", () => {
  it("treats a date-only value as end-of-day in the user's timezone", () => {
    const due = dueInputToUtc("2026-12-17", "Africa/Lagos");
    expect(due).toBeInstanceOf(Date);
    // 23:59:59.999 Lagos = 22:59:59.999 UTC
    expect((due as Date).toISOString()).toBe("2026-12-17T22:59:59.999Z");
  });

  it("treats a datetime value as wall time in the user's timezone", () => {
    const due = dueInputToUtc("2026-12-17T14:30", "Africa/Lagos");
    expect((due as Date).toISOString()).toBe("2026-12-17T13:30:00.000Z");
  });

  it("returns null for empty input", () => {
    expect(dueInputToUtc("", "UTC")).toBeNull();
    expect(dueInputToUtc("   ", "UTC")).toBeNull();
  });

  it("rejects malformed values", () => {
    expect(dueInputToUtc("tomorrow", "UTC")).toBe(INVALID_DATE);
    expect(dueInputToUtc("2026-13-45", "UTC")).toBe(INVALID_DATE);
    expect(dueInputToUtc("2026-02-30", "UTC")).toBe(INVALID_DATE); // doesn't exist
    expect(dueInputToUtc("2026-12-17T25:00", "UTC")).toBe(INVALID_DATE);
    expect(dueInputToUtc("17/12/2026", "UTC")).toBe(INVALID_DATE);
  });
});

describe("dueLabel", () => {
  const tz = "Africa/Lagos";
  const now = new Date("2026-12-17T10:00:00.000Z"); // 11:00 Lagos

  it("flags overdue tasks (before today)", () => {
    const due = new Date("2026-12-16T09:00:00.000Z");
    const result = dueLabel(due, tz, now);
    expect(result.isOverdue).toBe(true);
    expect(result.tone).toBe("overdue");
    expect(result.label).toContain("Yesterday");
  });

  it("labels today's tasks with their time", () => {
    const due = new Date("2026-12-17T16:00:00.000Z"); // 17:00 Lagos, later today
    const result = dueLabel(due, tz, now);
    expect(result.label).toMatch(/^Today,/);
    expect(result.isOverdue).toBe(false);
    expect(result.tone).toBe("today");
  });

  it("marks a passed moment today as overdue while keeping the day label", () => {
    const due = new Date("2026-12-17T08:00:00.000Z"); // 09:00 Lagos, past
    const result = dueLabel(due, tz, now);
    expect(result.isOverdue).toBe(true);
    expect(result.label).toMatch(/^Today,/);
  });

  it("handles tomorrow and no due date", () => {
    const tomorrow = new Date("2026-12-18T12:00:00.000Z");
    expect(dueLabel(tomorrow, tz, now).label).toContain("Tomorrow");
    expect(dueLabel(null, tz, now)).toEqual({
      label: "No due date",
      tone: "none",
      isOverdue: false,
    });
  });
});

describe("startOfWeekInTz", () => {
  it("returns Monday 00:00 in the given timezone", () => {
    // 2026-12-17 is a Thursday
    const monday = startOfWeekInTz(new Date("2026-12-17T10:00:00Z"), "Africa/Lagos");
    expect(ymdInTz(monday, "Africa/Lagos")).toBe("2026-12-14");
    expect(monday.toISOString()).toBe("2026-12-13T23:00:00.000Z");
  });
});
