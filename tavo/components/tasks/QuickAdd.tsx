"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, ChevronDown, Plus, X } from "lucide-react";
import { createItemAction } from "@/actions/items";
import { PRIORITIES, type ActionState } from "@/lib/validation";
import { DueDateFields } from "@/components/tasks/DueDateFields";
import { useToast } from "@/components/ui/Toast";

type ListOption = { id: string; name: string };

type QuickAddProps = {
  /** Fixed target list — omit to offer a list picker. */
  listId?: string;
  lists?: ListOption[];
  /** Pre-set due date (YYYY-MM-DD), e.g. "today" on the Today page. */
  defaultDueDate?: string;
  placeholder?: string;
  autoFocus?: boolean;
};

/** Inline add form: title first, optional details on demand. */
export function QuickAdd({
  listId,
  lists,
  defaultDueDate = "",
  placeholder = "Add a task and press Enter…",
  autoFocus,
}: QuickAddProps) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [dueTime, setDueTime] = useState("");
  const [description, setDescription] = useState("");
  const [targetList, setTargetList] = useState(lists?.[0]?.id ?? "");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const options = lists ?? [];
  const needsListChoice = !listId && options.length > 0;
  const activeListId = listId ?? targetList;

  const resetDetails = () => {
    setPriority("MEDIUM");
    setDueDate(defaultDueDate);
    setDueTime("");
    setDescription("");
    setDetailsOpen(false);
  };

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!title.trim() || pending) return;
    if (!activeListId) {
      toast.error("Create a list first — tasks live inside lists.");
      return;
    }

    const fd = new FormData();
    fd.set("listId", activeListId);
    fd.set("title", title.trim());
    fd.set("priority", priority);
    fd.set("description", description);
    if (dueDate) {
      fd.set("dueDate", dueDate);
      if (dueTime) fd.set("dueTime", dueTime);
    }

    startTransition(async () => {
      const res: ActionState = await createItemAction(null, fd);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      setTitle("");
      resetDetails();
      toast.success("Task added.");
      router.refresh();
      inputRef.current?.focus();
    });
  };

  if (!listId && options.length === 0) {
    return null; // pages render a create-list CTA instead
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-line bg-surface p-2.5">
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"
        >
          <Plus className="size-4" />
        </span>

        {needsListChoice && (
          <select
            aria-label="Add to list"
            className="input !w-auto !py-1.5 text-sm"
            value={activeListId}
            onChange={(e) => setTargetList(e.target.value)}
          >
            {options.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        )}

        <input
          ref={inputRef}
          className="input !border-transparent !bg-transparent flex-1 !shadow-none focus:!border-line-strong focus:!bg-surface"
          placeholder={placeholder}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={300}
          autoComplete="off"
          autoFocus={autoFocus}
          aria-label="Task title"
        />

        <button
          type="button"
          className="btn btn-ghost btn-sm !px-2"
          onClick={() => setDetailsOpen((v) => !v)}
          aria-expanded={detailsOpen}
          aria-controls="quickadd-details"
        >
          <CalendarPlus className="size-4" aria-hidden />
          <span className="hidden sm:inline">Details</span>
          <ChevronDown
            className={`size-3.5 transition-transform ${detailsOpen ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>

        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={pending || !title.trim()}
        >
          {pending ? "Adding…" : "Add"}
        </button>
      </div>

      {detailsOpen && (
        <div id="quickadd-details" className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="quickadd-priority">
              Priority
            </label>
            <select
              id="quickadd-priority"
              className="input"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0) + p.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>

          <DueDateFields
            idPrefix="quickadd"
            date={dueDate}
            time={dueTime}
            onDate={setDueDate}
            onTime={setDueTime}
          />

          <div className="sm:col-span-2">
            <label className="label" htmlFor="quickadd-desc">
              Notes <span className="font-normal text-muted">(optional)</span>
            </label>
            <textarea
              id="quickadd-desc"
              className="input min-h-16 resize-y"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
            />
          </div>

          <div className="flex justify-end sm:col-span-2">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setDueDate("");
                setDueTime("");
                setDescription("");
                setPriority("MEDIUM");
                setDetailsOpen(false);
              }}
            >
              <X className="size-3.5" aria-hidden /> Clear details
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
