"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { resetPasswordAction } from "@/actions/auth";
import type { ActionState } from "@/lib/validation";

export function ResetForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    resetPasswordAction,
    null,
  );
  const [show, setShow] = useState(false);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />

      {state?.error && (
        <div
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger"
        >
          {state.error}
        </div>
      )}

      <div>
        <label className="label" htmlFor="reset-password">
          New password
        </label>
        <div className="relative">
          <input
            id="reset-password"
            name="password"
            type={show ? "text" : "password"}
            className="input !pr-11"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            required
            minLength={8}
            aria-invalid={fe.password ? true : undefined}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-muted hover:text-ink"
          >
            {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        </div>
        {fe.password && (
          <p className="field-error" role="alert">
            {fe.password}
          </p>
        )}
      </div>

      <div>
        <label className="label" htmlFor="reset-confirm">
          Confirm new password
        </label>
        <input
          id="reset-confirm"
          name="confirm"
          type={show ? "text" : "password"}
          className="input"
          placeholder="Repeat the password"
          autoComplete="new-password"
          required
          aria-invalid={fe.confirm ? true : undefined}
        />
        {fe.confirm && (
          <p className="field-error" role="alert">
            {fe.confirm}
          </p>
        )}
      </div>

      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? (
          <>
            <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Updating…
          </>
        ) : (
          <>
            <KeyRound className="size-4" aria-hidden />
            Set new password
          </>
        )}
      </button>
    </form>
  );
}
