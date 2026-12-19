"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createListAction, updateListAction } from "@/actions/lists";
import { LIST_COLORS, colorStyles } from "@/components/lists/listMeta";
import {
  LIST_ICON_KEYS,
  LIST_ICONS,
  LIST_ICON_LABELS,
} from "@/components/lists/listIcons";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import type { ActionState } from "@/lib/validation";
import type { ListCardData } from "@/components/lists/ListCard";

type ListDialogProps = {
  open: boolean;
  onClose: () => void;
  /** Present → edit mode; absent → create mode. */
  list?: ListCardData | null;
};

/** Create / edit a list: name, description, colour and icon. */
export function ListDialog({ open, onClose, list }: ListDialogProps) {
  const router = useRouter();
  const toast = useToast();
  const editing = !!list;

  const [color, setColor] = useState(list?.color ?? "indigo");
  const [icon, setIcon] = useState(list?.icon ?? "list");

  const action = editing ? updateListAction : createListAction;
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    null,
  );

  // Reset local selections when the dialog opens or its target changes
  // (render-phase adjustment — avoids effect-driven cascades).
  const [prevTarget, setPrevTarget] = useState<{ open: boolean; list: ListCardData | null | undefined }>({
    open,
    list,
  });
  if (prevTarget.open !== open || prevTarget.list !== list) {
    setPrevTarget({ open, list });
    setColor(list?.color ?? "indigo");
    setIcon(list?.icon ?? "list");
  }

  useEffect(() => {
    if (!state) return;
    if (state.success) {
      toast.success(state.success);
      onClose();
      router.refresh();
    } else if (state.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const title = editing ? "Edit list" : "New list";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={
        editing
          ? "Rename the list or give it a new look."
          : "Lists keep related tasks together — work, errands, study…"
      }
    >
      <form action={formAction} className="space-y-4">
        {editing && <input type="hidden" name="listId" value={list!.id} />}

        <div>
          <label className="label" htmlFor="list-name">
            Name
          </label>
          <input
            id="list-name"
            name="name"
            className="input"
            required
            maxLength={80}
            autoComplete="off"
            defaultValue={list?.name ?? ""}
            placeholder="e.g. Weekly groceries"
          />
        </div>

        <div>
          <label className="label" htmlFor="list-description">
            Description <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="list-description"
            name="description"
            className="input min-h-16 resize-y"
            maxLength={300}
            defaultValue={list?.description ?? ""}
            placeholder="What belongs in this list?"
          />
        </div>

        {/* Colour */}
        <fieldset>
          <legend className="label">Colour</legend>
          <input type="hidden" name="color" value={color} />
          <div className="flex flex-wrap gap-2">
            {LIST_COLORS.map((key) => {
              const styles = colorStyles(key);
              const selected = color === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setColor(key)}
                  aria-pressed={selected}
                  aria-label={`${styles.label} colour`}
                  title={styles.label}
                  className={`grid size-8 place-items-center rounded-full transition ${
                    selected
                      ? "ring-2 ring-accent ring-offset-2 ring-offset-surface"
                      : "hover:scale-110"
                  }`}
                >
                  <span className={`size-5 rounded-full ${styles.dot}`} />
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Icon */}
        <fieldset>
          <legend className="label">Icon</legend>
          <input type="hidden" name="icon" value={icon} />
          <div className="flex flex-wrap gap-1.5">
            {LIST_ICON_KEYS.map((key) => {
              const Icon = LIST_ICONS[key];
              const selected = icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIcon(key)}
                  aria-pressed={selected}
                  aria-label={`${LIST_ICON_LABELS[key]} icon`}
                  title={LIST_ICON_LABELS[key]}
                  className={`grid size-9 place-items-center rounded-lg border transition ${
                    selected
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
                  }`}
                >
                  <Icon className="size-4.5" aria-hidden />
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="flex justify-end gap-2.5 pt-1">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : editing ? "Save changes" : "Create list"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
