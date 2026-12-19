import { z } from "zod";

/** Shared shape returned by all form-based server actions. */
export type ActionState = {
  ok?: boolean;
  error?: string;
  success?: string;
  /** Per-field validation messages (empty fields, bad formats, …). */
  fieldErrors?: Record<string, string>;
  /** Development-only password-reset link (never exposed in production). */
  devLink?: string;
} | null;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailField(requiredMessage = "Email is required.") {
  return z
    .string()
    .trim()
    .min(1, requiredMessage)
    .max(254, "Email is too long.")
    .refine((v) => EMAIL_RE.test(v), "Enter a valid email address.");
}

export const timezoneField = z
  .string()
  .trim()
  .min(1, "Choose a timezone.")
  .refine((tz) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "That timezone is not valid.");

/* ------------------------------------------------------------- auth forms */

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(80, "Name must be under 80 characters."),
  email: emailField(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(200, "Password must be under 200 characters."),
});

export const loginSchema = z.object({
  email: emailField(),
  password: z.string().min(1, "Password is required.").max(200),
});

export const forgotSchema = z.object({ email: emailField() });

export const resetSchema = z
  .object({
    token: z.string().min(1, "This reset link is missing its token."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(200, "Password must be under 200 characters."),
    confirm: z.string().min(1, "Confirm your new password."),
  })
  .refine((d) => d.password === d.confirm, {
    message: "Passwords do not match.",
    path: ["confirm"],
  });

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password.").max(200),
    next: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .max(200),
    confirm: z.string().min(1, "Confirm your new password."),
  })
  .refine((d) => d.next === d.confirm, {
    message: "Passwords do not match.",
    path: ["confirm"],
  });

/* ----------------------------------------------------------- profile form */

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(80, "Name must be under 80 characters."),
  timezone: timezoneField,
});

export const deleteAccountSchema = z.object({
  email: emailField("Type your email to confirm."),
  password: z.string().min(1, "Enter your password to confirm."),
});

/* -------------------------------------------------------------- list form */

export const LIST_COLORS = [
  "indigo",
  "violet",
  "emerald",
  "teal",
  "sky",
  "amber",
  "rose",
  "slate",
] as const;

export const LIST_ICONS = [
  "list",
  "work",
  "home",
  "study",
  "shop",
  "health",
  "travel",
  "code",
  "money",
  "goal",
] as const;

export const listSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give your list a name.")
    .max(80, "List name must be under 80 characters."),
  description: z
    .string()
    .trim()
    .max(300, "Description must be under 300 characters.")
    .optional()
    .transform((v) => (v ? v : null)),
  color: z.enum(LIST_COLORS).default("indigo"),
  icon: z.enum(LIST_ICONS).default("list"),
});

/* -------------------------------------------------------------- item form */

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type Priority = (typeof PRIORITIES)[number];
export type Status = "OPEN" | "DONE";

export const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const DATE_TIME_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/;

export const itemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "What needs doing?")
    .max(300, "Title must be under 300 characters."),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be under 2000 characters.")
    .optional()
    .transform((v) => (v ? v : null)),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  // "" = no due date; "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM" (interpreted in the
  // user's timezone — see dates.ts).
  dueAt: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || DATE_ONLY_RE.test(v) || DATE_TIME_RE.test(v),
      "Use a valid date, e.g. 2026-12-17.",
    )
    .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), "That date does not exist."),
});

/* ------------------------------------------------------------ share forms */

export const shareSchema = z.object({
  email: emailField("Enter their email address."),
  permission: z.enum(["VIEW", "EDIT"], "Choose a permission."),
});

/* ------------------------------------------------------------- utilities */

export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Please check the form and try again.";
  return issue.message;
}

export function fieldIssues(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
