"use client";

import { useActionState, useState } from "react";
import { Download, Trash, TriangleExclamationPoint } from "lucide-react";
import { deleteAccountAction } from "@/actions/settings";
import { appPath } from "@/lib/paths";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import type { ActionState } from "@/lib/validation";

export function DataSection({ email }: { email: string }) {
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    deleteAccountAction,
    null,
  );

  // Notify + keep the dialog open when the server rejects the deletion
  // (render-phase adjustment keyed on the incoming state).
  const [seenState, setSeenState] = useState<ActionState>(null);
  if (seenState !== state) {
    setSeenState(state);
    if (state?.error) {
      toast.error(state.error);
      setConfirmOpen(true);
    }
    // success → server redirect to /login?deleted=1
  }

  const fe = state?.fieldErrors ?? {};

  return (
    <div className="space-y-5">
      {/* Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/50 p-4">
        <div>
          <p className="text-sm font-semibold">Export my data</p>
          <p className="mt-0.5 text-xs text-muted">
            Download every list, task and share as JSON — no tracking, no
            surprises.
          </p>
        </div>
        <a href={appPath("/api/export")} download className="btn btn-outline btn-sm">
          <Download className="size-4" aria-hidden />
          Export JSON
        </a>
      </div>

      {/* Danger zone */}
      <div className="rounded-xl border border-danger/30 bg-danger-soft/50 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-danger">
          <TriangleExclamationPoint className="size-4" aria-hidden />
          Delete account
        </p>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">
          Permanently removes your account, lists, tasks and shares. Other
          people keep their own lists; tasks you added to shared lists remain
          (without your name). This cannot be undone.
        </p>
        <button
          type="button"
          className="btn btn-danger btn-sm mt-3"
          onClick={() => setConfirmOpen(true)}
        >
          <Trash className="size-3.5" aria-hidden />
          Delete my account
        </button>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Delete your account?"
        description="This permanently erases everything tied to your account."
      >
        <form action={formAction} className="space-y-4">
          <div>
            <label className="label" htmlFor="delete-email">
              Type <span className="font-bold">{email}</span> to confirm
            </label>
            <input
              id="delete-email"
              name="email"
              type="email"
              className="input"
              placeholder={email}
              autoComplete="off"
              required
              aria-invalid={fe.email ? true : undefined}
            />
            {fe.email && <p className="field-error" role="alert">{fe.email}</p>}
          </div>

          <div>
            <label className="label" htmlFor="delete-password">
              Your password
            </label>
            <input
              id="delete-password"
              name="password"
              type="password"
              className="input"
              autoComplete="current-password"
              required
              aria-invalid={fe.password ? true : undefined}
            />
            {fe.password && <p className="field-error" role="alert">{fe.password}</p>}
          </div>

          {state?.error && !fe.email && !fe.password && (
            <p className="field-error" role="alert">
              {state.error}
            </p>
          )}

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setConfirmOpen(false)}
              disabled={pending}
            >
              Keep my account
            </button>
            <button type="submit" className="btn btn-danger" disabled={pending}>
              {pending ? "Deleting…" : "Permanently delete"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
