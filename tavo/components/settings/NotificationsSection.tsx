"use client";

import { useActionState, useEffect, useRef } from "react";
import { Mail } from "lucide-react";
import { setDigestAction } from "@/actions/settings";
import { useToast } from "@/components/ui/Toast";
import type { ActionState } from "@/lib/validation";

export function NotificationsSection({ weeklyDigest }: { weeklyDigest: boolean }) {
  const toast = useToast();
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    setDigestAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) toast.success(state.success);
    else if (state?.error) toast.error(state.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface-2/50 p-4">
        <span className="checkbox-hit mt-0.5 shrink-0">
          <input
            type="checkbox"
            name="weeklyDigest"
            defaultChecked={weeklyDigest}
            className="peer sr-only"
          />
          <span className="checkbox-box">
            <svg viewBox="0 0 12 12" className="size-3 fill-none text-white" aria-hidden>
              <path
                d="M2.5 6.2 5 8.6l4.5-5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Mail className="size-4 text-accent" aria-hidden />
            Weekly progress digest
          </span>
          <span className="mt-0.5 block text-xs leading-relaxed text-muted">
            A short Monday summary: what you finished last week and what&apos;s due
            next. Requires SMTP to be configured on the server (see README);
            the preference is stored either way.
          </span>
        </span>
      </label>

      <div className="flex justify-end">
        <button
          type="submit"
          className="btn btn-outline btn-sm"
          disabled={pending}
        >
          {pending ? "Saving…" : "Save preference"}
        </button>
      </div>
    </form>
  );
}
