"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Search, X } from "lucide-react";
import { clearCompletedAction, reorderItemsAction } from "@/actions/items";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskRow, type TaskRowItem } from "@/components/tasks/TaskRow";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

type Filter = "all" | "open" | "done";

type BoardItem = TaskRowItem & { status: string; position: number };

type Props = {
  list: { id: string; name: string };
  items: BoardItem[];
  timezone: string;
  canEdit: boolean;
};

/**
 * The interactive core of a list page:
 * add / toggle / edit / delete tasks, filter (All · Open · Done), search,
 * confirmed bulk-clear of completed tasks, and drag-and-drop reordering
 * (with a full keyboard alternative via the drag handle).
 */
export function ListDetailBoard({ list, items, timezone, canEdit }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Server order for both status groups (open first, done second).
  const serverOpen = useMemo(
    () => items.filter((i) => i.status === "OPEN").map((i) => i.id),
    [items],
  );
  const serverDone = useMemo(
    () => items.filter((i) => i.status === "DONE").map((i) => i.id),
    [items],
  );

  const [openOrder, setOpenOrder] = useState<string[]>(serverOpen);
  const [doneOrder, setDoneOrder] = useState<string[]>(serverDone);

  // Re-sync when the server sends a new ordering (render-phase adjustment).
  const [prevServer, setPrevServer] = useState<{
    open: string[];
    done: string[];
  }>({ open: serverOpen, done: serverDone });
  if (prevServer.open !== serverOpen || prevServer.done !== serverDone) {
    setPrevServer({ open: serverOpen, done: serverDone });
    setOpenOrder(serverOpen);
    setDoneOrder(serverDone);
  }

  const byId = useMemo(() => {
    const map = new Map<string, BoardItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  const counts = {
    all: items.length,
    open: serverOpen.length,
    done: serverDone.length,
  };

  const matches = (item: BoardItem): boolean => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      (item.description ?? "").toLowerCase().includes(q)
    );
  };

  const visibleOpen = openOrder
    .map((id) => byId.get(id))
    .filter((i): i is BoardItem => !!i && matches(i));
  const visibleDone = doneOrder
    .map((id) => byId.get(id))
    .filter((i): i is BoardItem => !!i && matches(i));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const statusOf = (id: unknown): string | null => {
    if (id == null) return null;
    const key = String(id);
    return byId.get(key)?.status ?? null;
  };

  // Never allow a drag to cross the open/done boundary.
  const collisionDetection: typeof closestCenter = (args) => {
    const activeStatus = statusOf(args.active.id);
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter(
        (c) => statusOf(c.id) === activeStatus,
      ),
    });
  };

  const onDragStart = (event: DragStartEvent) => {
    if (!canEdit) return;
    setActiveId(String(event.active.id));
  };

  const onDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    if (!canEdit) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeStatus = statusOf(active.id);
    const overStatus = statusOf(over.id);
    if (!activeStatus || activeStatus !== overStatus) return; // no cross-group

    const setter = activeStatus === "OPEN" ? setOpenOrder : setDoneOrder;
    const current = activeStatus === "OPEN" ? openOrder : doneOrder;
    const from = current.indexOf(String(active.id));
    const to = current.indexOf(String(over.id));
    if (from < 0 || to < 0) return;

    const next = arrayMove(current, from, to);
    setter(next);

    startTransition(async () => {
      const res = await reorderItemsAction(
        list.id,
        activeStatus === "OPEN" ? next : openOrder,
        activeStatus === "DONE" ? next : doneOrder,
      );
      if (res?.error) {
        toast.error(res.error);
        router.refresh(); // resync with the server truth
        return;
      }
      router.refresh();
    });
  };

  const handleClearCompleted = () => {
    startTransition(async () => {
      const res = await clearCompletedAction(list.id);
      setConfirmClear(false);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(res?.success ?? "Completed tasks cleared.");
      router.refresh();
    });
  };

  const renderRow = (item: BoardItem) => (
    <SortableRow
      key={item.id}
      item={item}
      timezone={timezone}
      enabled={canEdit && !query.trim()}
    />
  );

  const showOpen = filter !== "done";
  const showDone = filter !== "open";

  return (
    <div className="space-y-4">
      {canEdit && (
        <QuickAdd listId={list.id} placeholder={`Add a task to ${list.name}…`} />
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Filter tasks" className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All", counts.all],
              ["open", "Open", counts.open],
              ["done", "Done", counts.done],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={`chip border transition-colors ${
                filter === key
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
              }`}
            >
              {label}
              <span className="opacity-70">{count}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              type="search"
              className="input !py-1.5 !pl-9"
              placeholder="Search in list…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search in this list"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </div>

          {canEdit && counts.done > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm !text-danger"
              onClick={() => setConfirmClear(true)}
            >
              Clear completed
            </button>
          )}
        </div>
      </div>

      {/* Board */}
      {counts.all === 0 ? (
        <EmptyState
          title={canEdit ? "This list is empty" : "Nothing here yet"}
          description={
            canEdit
              ? "Add your first task above. Give it a due date and priority if it matters."
              : "The owner hasn't added any tasks to this list yet."
          }
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setActiveId(null)}
          accessibility={{
            announcements: {
              onDragStart: ({ active }) =>
                `Picked up task ${byId.get(String(active.id))?.title ?? ""}.`,
              onDragOver: ({ active, over }) => {
                if (!over || statusOf(active.id) !== statusOf(over.id)) return "";
                const list_ =
                  statusOf(active.id) === "OPEN" ? "open tasks" : "completed tasks";
                return `Task is now in position ${
                  (statusOf(active.id) === "OPEN" ? openOrder : doneOrder).indexOf(
                    String(over.id),
                  ) + 1
                } of ${list_}.`;
              },
              onDragEnd: ({ active, over }) =>
                over && statusOf(active.id) === statusOf(over.id)
                  ? `Dropped task ${byId.get(String(active.id))?.title ?? ""}.`
                  : "Drag cancelled.",
              onDragCancel: () => "Drag cancelled.",
            },
            screenReaderInstructions: {
              draggable:
                "Space or Enter to pick up a task, arrow keys to move it, Space or Enter to drop, Escape to cancel.",
            },
          }}
        >
          {showOpen && (
            <section aria-label="Open tasks" className="space-y-2">
              {visibleOpen.length > 0 ? (
                <SortableContext
                  items={visibleOpen.map((i) => i.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <ul className="space-y-2">{visibleOpen.map(renderRow)}</ul>
                </SortableContext>
              ) : filter === "open" && !query ? (
                <EmptyState
                  compact
                  title="All caught up — no open tasks"
                  description="Switch to All to see completed work, or add something new."
                />
              ) : null}
            </section>
          )}

          {showDone && visibleDone.length > 0 && (
            <section aria-label="Completed tasks" className="space-y-2">
              <h3 className="section-title pt-2">Completed</h3>
              <SortableContext
                items={visibleDone.map((i) => i.id)}
                strategy={verticalListSortingStrategy}
              >
                <ul className="space-y-2">{visibleDone.map(renderRow)}</ul>
              </SortableContext>
            </section>
          )}

          {showOpen && showDone && visibleOpen.length === 0 && visibleDone.length === 0 && (
            <EmptyState
              compact
              title="No tasks match your search"
              description="Try a different keyword."
            />
          )}
        </DndContext>
      )}

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={handleClearCompleted}
        title="Clear completed tasks?"
        body={
          <>
            All {counts.done} completed task
            {counts.done === 1 ? "" : "s"} in this list will be permanently
            deleted. Open tasks are unaffected.
          </>
        }
        confirmLabel={`Clear ${counts.done} completed`}
      />

      {activeId && (
        <span className="sr-only" role="status">
          Dragging {byId.get(activeId)?.title}
        </span>
      )}
      {pending ? <span className="sr-only" role="status">Saving order…</span> : null}
    </div>
  );
}

/* ------------------------------------------------------------ sortable row */

function SortableRow({
  item,
  timezone,
  enabled,
}: {
  item: BoardItem;
  timezone: string;
  enabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id, disabled: !enabled });

  const handle = enabled ? (
    <button
      type="button"
      {...attributes}
      {...listeners}
      className="mt-1.5 -ml-1 cursor-grab touch-none rounded-md p-1 text-muted opacity-60 transition hover:bg-surface-2 hover:text-ink hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
      aria-label={`Reorder "${item.title}"`}
      title="Drag to reorder — or keyboard: focus this handle, press Space, use arrow keys, press Space again"
    >
      <GripVertical className="size-4" aria-hidden />
    </button>
  ) : null;

  return (
    <TaskRow
      item={item}
      timezone={timezone}
      showList={false}
      handle={handle}
      liRef={setNodeRef}
      liStyle={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.55 : undefined,
        position: isDragging ? "relative" : undefined,
        zIndex: isDragging ? 10 : undefined,
      }}
    />
  );
}
