"use client";

import { useActionState, useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { changePasswordAction } from "@/actions/auth";
import { useToast } from "@/components/ui/Toast";
import type { ActionState } from "@/lib/validation";

export function SecuritySection() {
  const toast = useToast();
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    changePasswordAction,
    null,
  );
  const [show, setShow] = useState(false);
  const fe = state?.fieldErrors ?? {};

  useEffect(() => {
    if (state?.success) {
      toast.success(state.success);
      (document.getElementById("pw-form") as HTMLFormElement | null)?.reset();
    } else if (state?.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form id="pw-form" action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="pw-current">
            Current password
          </label>
          <input
            id="pw-current"
            name="current"
            type={show ? "text" : "password"}
            className="input"
            autoComplete="current-password"
            required
            aria-invalid={fe.current ? true : undefined}
          />
          {fe.current && <p className="field-error" role="alert">{fe.current}</p>}
        </div>
        <div>
          <label className="label" htmlFor="pw-next">
            New password
          </label>
          <input
            id="pw-next"
            name="next"
            type={show ? "text" : "password"}
            className="input"
            autoComplete="new-password"
            required
            minLength={8}
            aria-invalid={fe.next ? true : undefined}
          />
          {fe.next && <p className="field-error" role="alert">{fe.next}</p>}
        </div>
        <div>
          <label className="label" htmlFor="pw-confirm">
            Confirm new
          </label>
          <input
            id="pw-confirm"
            name="confirm"
            type={show ? "text" : "password"}
            className="input"
            autoComplete="new-password"
            required
            aria-invalid={fe.confirm ? true : undefined}
          />
          {fe.confirm && <p className="field-error" role="alert">{fe.confirm}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setShow((v) => !v)}
        >
          {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          {show ? "Hide passwords" : "Show passwords"}
        </button>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? (
            <>
              <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              Updating…
            </>
          ) : (
            <>
              <KeyRound className="size-4" aria-hidden />
              Change password
            </>
          )}
        </button>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <ShieldCheck className="size-3.5" aria-hidden />
        Passwords are hashed with Argon2id and never stored in plain text.
      </p>
    </form>
  );
}
