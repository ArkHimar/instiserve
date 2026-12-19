"use client";

import { useActionState, useEffect, useRef } from "react";
import { Globe, Save } from "lucide-react";
import { updateProfileAction } from "@/actions/settings";
import { useToast } from "@/components/ui/Toast";
import type { ActionState } from "@/lib/validation";

export function ProfileForm({
  name,
  email,
  timezone,
  timezones,
}: {
  name: string;
  email: string;
  timezone: string;
  timezones: string[];
}) {
  const toast = useToast();
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    updateProfileAction,
    null,
  );
  const tzRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (state?.success) toast.success(state.success);
    else if (state?.error) toast.error(state.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const inList = timezones.includes(timezone) || timezone === detected;

  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="profile-name">
            Display name
          </label>
          <input
            id="profile-name"
            name="name"
            className="input"
            defaultValue={name}
            required
            maxLength={80}
            autoComplete="name"
            aria-invalid={fe.name ? true : undefined}
          />
          {fe.name && <p className="field-error" role="alert">{fe.name}</p>}
        </div>

        <div>
          <label className="label" htmlFor="profile-email">
            Email
          </label>
          <input
            id="profile-email"
            className="input"
            value={email}
            readOnly
            disabled
            aria-describedby="email-locked"
          />
          <p id="email-locked" className="mt-1 text-xs text-muted">
            Sign-in email — contact support to change it.
          </p>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="profile-timezone">
          Timezone
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Globe
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <select
              id="profile-timezone"
              name="timezone"
              ref={tzRef}
              className="input !pl-9"
              defaultValue={timezone}
              aria-invalid={fe.timezone ? true : undefined}
            >
              {!inList && <option value={timezone}>{timezone}</option>}
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              if (tzRef.current && detected) tzRef.current.value = detected;
            }}
          >
            Use device
          </button>
        </div>
        {fe.timezone && <p className="field-error" role="alert">{fe.timezone}</p>}
      </div>

      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? (
            <>
              <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              Saving…
            </>
          ) : (
            <>
              <Save className="size-4" aria-hidden />
              Save profile
            </>
          )}
        </button>
      </div>
    </form>
  );
}
