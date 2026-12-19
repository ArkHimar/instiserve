"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mail, UserRound, X } from "lucide-react";
import {
  revokeShareAction,
  setSharePermissionAction,
  shareListAction,
} from "@/actions/shares";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import type { ActionState } from "@/lib/validation";
import type { ListShareRow } from "@/components/lists/types";
import type { ListCardData } from "@/components/lists/ListCard";

type ShareDialogProps = {
  open: boolean;
  onClose: () => void;
  list: ListCardData | null;
  shares: ListShareRow[];
};

/**
 * Owner-only sharing: invite a registered account by email as viewer or
 * editor, adjust permissions and revoke access. Invitees accept from the
 * “Shared with me” page — access is enforced on the server either way.
 */
export function ShareDialog({ open, onClose, list, shares }: ShareDialogProps) {
  const router = useRouter();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);

  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    shareListAction,
    null,
  );
  const [permission, setPermission] = useState<"VIEW" | "EDIT">("VIEW");
  const [busyShareId, setBusyShareId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (!state) return;
    if (state.success) {
      toast.success(state.success);
      formRef.current?.reset();
      router.refresh();
    } else if (state.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Reset the permission picker whenever the dialog opens
  // (render-phase adjustment — avoids effect-driven cascades).
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) setPermission("VIEW");
  }

  if (!list) return null;

  const runShareOp = async (shareId: string, op: () => Promise<ActionState>) => {
    setBusyShareId(shareId);
    startTransition(async () => {
      const res = await op();
      setBusyShareId(null);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      if (res?.success) toast.success(res.success);
      router.refresh();
    });
  };

  const accepted = shares.filter((s) => s.acceptedAt);
  const pendingRows = shares.filter((s) => !s.acceptedAt);

  const shareRow = (row: ListShareRow) => {
    const busy = busyShareId === row.id;
    const displayName = row.user.name?.trim() || row.user.email;
    const initials = (displayName[0] ?? "?").toUpperCase();

    return (
      <li
        key={row.id}
        className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5"
      >
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-bold text-ink-soft"
        >
          {initials}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{displayName}</p>
          <p className="truncate text-xs text-muted">{row.user.email}</p>
        </div>

        {!row.acceptedAt && (
          <span className="chip border border-warn/30 bg-warn-soft text-warn">
            Pending
          </span>
        )}

        <select
          className="input !w-auto !py-1.5 text-xs"
          value={row.permission === "EDIT" ? "EDIT" : "VIEW"}
          disabled={busy}
          aria-label={`Permission for ${displayName}`}
          onChange={(e) => {
            const next = e.target.value === "EDIT" ? "EDIT" : "VIEW";
            if (next !== row.permission) {
              void runShareOp(row.id, () =>
                setSharePermissionAction(row.id, next),
              );
            }
          }}
        >
          <option value="VIEW">Can view</option>
          <option value="EDIT">Can edit</option>
        </select>

        <button
          type="button"
          className="btn-icon btn hover:!text-danger"
          disabled={busy}
          aria-label={`Revoke ${displayName}'s access`}
          title="Revoke access"
          onClick={() => void runShareOp(row.id, () => revokeShareAction(row.id))}
        >
          <X className="size-4" aria-hidden />
        </button>
      </li>
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Share “${list.name}”`}
      description="Invite a Tavo account to view or edit this list. They'll need to accept the invitation."
      wide
    >
      <form ref={formRef} action={formAction} className="space-y-3">
        <input type="hidden" name="listId" value={list.id} />

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="label" htmlFor={`share-email-${list.id}`}>
              Email address
            </label>
            <input
              id={`share-email-${list.id}`}
              name="email"
              type="email"
              className="input"
              required
              placeholder="teammate@example.com"
              autoComplete="email"
            />
          </div>
          <div>
            <label className="label" htmlFor={`share-perm-${list.id}`}>
              Permission
            </label>
            <select
              id={`share-perm-${list.id}`}
              name="permission"
              className="input !w-auto"
              value={permission}
              onChange={(e) =>
                setPermission(e.target.value === "EDIT" ? "EDIT" : "VIEW")
              }
            >
              <option value="VIEW">Can view</option>
              <option value="EDIT">Can edit</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Inviting…" : "Invite"}
          </button>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Mail className="size-3.5" aria-hidden />
          Viewers can read tasks; editors can add, edit and reorder them. Only
          you can rename, delete or reshare the list.
        </p>
      </form>

      <div className="mt-5 space-y-2">
        <h3 className="section-title">People with access</h3>
        <ul className="space-y-2">
          <li className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 px-3 py-2.5">
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent"
            >
              <UserRound className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">You</p>
              <p className="truncate text-xs text-muted">Owner</p>
            </div>
            <span className="chip border border-line bg-surface text-muted">
              Owner
            </span>
          </li>

          {pendingRows.map(shareRow)}
          {accepted.map(shareRow)}

          {shares.length === 0 && (
            <li className="rounded-xl border border-dashed border-line-strong px-3 py-4 text-center text-xs text-muted">
              Not shared with anyone yet.
            </li>
          )}
        </ul>
      </div>
    </Modal>
  );
}
