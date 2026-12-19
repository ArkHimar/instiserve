"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { Eye, EyeOff, LogIn, UserPlus } from "lucide-react";
import { loginAction, signupAction } from "@/actions/auth";
import type { ActionState } from "@/lib/validation";

const DEMO_EMAIL = "demo@tavo.app";
const DEMO_PASSWORD = "TavoDemo!2026";

/** Shared login / sign-up form with clear field-level + global errors. */
export function AuthForm({
  mode,
  next,
  socialSignIn,
  providerError,
}: {
  mode: "login" | "signup";
  next?: string;
  socialSignIn?: ReactNode;
  providerError?: string | null;
}) {
  const isLogin = mode === "login";
  const action = isLogin ? loginAction : signupAction;
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    null,
  );

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const fe = state?.fieldErrors ?? {};

  return (
    <div className="card p-7 sm:p-8">
      <div className="mb-6">
        <h1 className="text-xl font-bold tracking-tight">
          {isLogin ? "Welcome back" : "Create your account"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {isLogin
            ? "Sign in to pick up where you left off."
            : "One reliable place for everything you need to do."}
        </p>
      </div>

      {(state?.error || providerError) && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger"
        >
          {state?.error ?? providerError}
        </div>
      )}

      <form action={formAction} className="space-y-4" noValidate>
        {next ? <input type="hidden" name="next" value={next} /> : null}

        {!isLogin && (
          <div>
            <label className="label" htmlFor="name">
              Name
            </label>
            <input
              id="name"
              name="name"
              className="input"
              placeholder="Ada Obi"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={fe.name ? true : undefined}
              aria-describedby={fe.name ? "name-error" : undefined}
              required
            />
            {fe.name && (
              <p id="name-error" className="field-error" role="alert">
                {fe.name}
              </p>
            )}
          </div>
        )}

        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="input"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={fe.email ? true : undefined}
            aria-describedby={fe.email ? "email-error" : undefined}
            required
          />
          {fe.email && (
            <p id="email-error" className="field-error" role="alert">
              {fe.email}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="label !mb-0" htmlFor="password">
              Password
            </label>
            {isLogin && (
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Forgot password?
              </Link>
            )}
          </div>
          <div className="relative mt-1.5">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              className="input !pr-11"
              placeholder={isLogin ? "Your password" : "At least 8 characters"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={fe.password ? true : undefined}
              aria-describedby={
                fe.password
                  ? "password-error"
                  : isLogin
                    ? undefined
                    : "password-hint"
              }
              required
              minLength={isLogin ? 1 : 8}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-muted hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden />
              ) : (
                <Eye className="size-4" aria-hidden />
              )}
            </button>
          </div>
          {!isLogin && !fe.password && (
            <p id="password-hint" className="mt-1 text-xs text-muted">
              At least 8 characters.
            </p>
          )}
          {fe.password && (
            <p id="password-error" className="field-error" role="alert">
              {fe.password}
            </p>
          )}
        </div>

        <button type="submit" className="btn btn-primary w-full" disabled={pending}>
          {pending ? (
            <>
              <Spinner /> {isLogin ? "Signing in…" : "Creating account…"}
            </>
          ) : (
            <>
              {isLogin ? (
                <LogIn className="size-4" aria-hidden />
              ) : (
                <UserPlus className="size-4" aria-hidden />
              )}
              {isLogin ? "Log in" : "Sign up"}
            </>
          )}
        </button>
      </form>

      {socialSignIn && (
        <div className="mt-5 space-y-3 border-t border-line pt-4">
          {socialSignIn}
        </div>
      )}

      {isLogin && (
        <div className="mt-4 rounded-xl border border-dashed border-line-strong bg-surface-2/60 p-3.5 text-center">
          <p className="text-xs font-semibold text-ink-soft">Judges & reviewers</p>
          <p className="mt-0.5 text-xs text-muted">
            demo@tavo.app · TavoDemo!2026 — preloaded with lists and tasks.
          </p>
          <button
            type="button"
            className="btn btn-outline btn-sm mt-2.5"
            onClick={() => {
              setEmail(DEMO_EMAIL);
              setPassword(DEMO_PASSWORD);
            }}
          >
            Fill demo credentials
          </button>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-muted">
        {isLogin ? (
          <>
            New to Tavo?{" "}
            <Link
              href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"}
              className="font-semibold text-accent hover:underline"
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link
              href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
              className="font-semibold text-accent hover:underline"
            >
              Log in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

function Spinner() {
  return (
    <span
      aria-hidden
      className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}
