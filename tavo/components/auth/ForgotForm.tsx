"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { forgotPasswordAction } from "@/actions/auth";
import type { ActionState } from "@/lib/validation";

export function ForgotForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    forgotPasswordAction,
    null,
  );
  const fe = state?.fieldErrors ?? {};

  if (state?.success) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-sm font-medium text-success"
        >
          {state.success}
        </div>

        {state.devLink && (
          <div className="rounded-xl border border-dashed border-accent/40 bg-accent-soft/60 p-4">
            <p className="text-xs font-bold tracking-wide text-accent uppercase">
              Development mode
            </p>
            <a
              href={state.devLink}
              className="mt-1.5 block break-all text-sm font-medium text-accent underline"
            >
              {state.devLink}
            </a>
            <p className="mt-2 text-xs text-muted">
              No SMTP server is configured locally — in production this link is
              emailed instead.
            </p>
          </div>
        )}

        <form action={formAction}>
          <input
            type="email"
            name="email"
            className="input"
            placeholder="Send another link to…"
            required
            aria-label="Email address"
          />
          <button type="submit" className="btn btn-outline mt-3 w-full" disabled={pending}>
            {pending ? "Sending…" : "Send another link"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">
          {state.error}
        </div>
      )}

      <div>
        <label className="label" htmlFor="forgot-email">
          Email
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          className="input"
          placeholder="you@example.com"
          autoComplete="email"
          required
          aria-invalid={fe.email ? true : undefined}
        />
        {fe.email && (
          <p className="field-error" role="alert">
            {fe.email}
          </p>
        )}
      </div>

      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? (
          <>
            <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Sending…
          </>
        ) : (
          <>
            <Send className="size-4" aria-hidden />
            Send reset link
          </>
        )}
      </button>
    </form>
  );
}
