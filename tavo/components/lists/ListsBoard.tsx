"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Pencil, Plus, Share2, Trash } from "lucide-react";
import { deleteListAction, reorderListsAction } from "@/actions/lists";
import {
  ListCard,
  ListDragHandle,
  type ListCardData,
} from "@/components/lists/ListCard";
import { ListDialog } from "@/components/lists/ListDialog";
import { ShareDialog } from "@/components/lists/ShareDialog";
import { DropdownMenu, MenuItem } from "@/components/ui/DropdownMenu";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import type { ListShareRow } from "@/components/lists/types";

type ListsBoardProps = {
  lists: (ListCardData & { ownerId: string })[];
  /** Share roster per list id (owner's lists only). */
  sharesByList: Record<string, ListShareRow[]>;
  canManage: boolean;
};

/**
 * Own-lists grid with drag-and-drop ordering (pointer + keyboard),
 * an inline "new list" card, and per-card edit / share / delete actions.
 */
export function ListsBoard({ lists, sharesByList, canManage }: ListsBoardProps) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  const [order, setOrder] = useState<string[]>(() => lists.map((l) => l.id));
  const [editing, setEditing] = useState<ListCardData | null>(null);
  const [sharing, setSharing] = useState<ListCardData | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleting, setDeleting] = useState<ListCardData | null>(null);

  // Resync ordering when the server sends new data (render-phase adjustment).
  const [prevLists, setPrevLists] = useState(lists);
  if (prevLists !== lists) {
    setPrevLists(lists);
    setOrder(lists.map((l) => l.id));
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const byId = new Map(lists.map((l) => [l.id, l]));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = order.indexOf(String(active.id));
    const to = order.indexOf(String(over.id));
    if (from < 0 || to < 0) return;

    const next = arrayMove(order, from, to);
    setOrder(next);

    startTransition(async () => {
      const res = await reorderListsAction(next);
      if (res?.error) {
        toast.error(res.error);
        router.refresh();
        return;
      }
      router.refresh();
    });
  };

  const handleDelete = (list: ListCardData) => {
    startTransition(async () => {
      const res = await deleteListAction(list.id);
      if (res?.error) toast.error(res.error);
      // successful delete redirects to /lists
    });
  };

  const ordered = order.map((id) => byId.get(id)).filter(Boolean) as (ListCardData & {
    ownerId: string;
  })[];

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{
          announcements: {
            onDragStart: ({ active }) =>
              `Picked up list ${byId.get(String(active.id))?.name ?? ""}.`,
            onDragOver: ({ active, over }) =>
              over
                ? `List ${byId.get(String(active.id))?.name ?? ""} is now in position ${
                    order.indexOf(String(over.id)) + 1
                  }.`
                : "",
            onDragEnd: ({ active, over }) =>
              over
                ? `Dropped list ${byId.get(String(active.id))?.name ?? ""}.`
                : "Drag cancelled.",
            onDragCancel: () => "Drag cancelled.",
          },
          screenReaderInstructions: {
            draggable:
              "Space or Enter to pick up a list, arrow keys to move it, Space or Enter to drop, Escape to cancel.",
          },
        }}
      >
        <SortableContext
          items={order}
          strategy={verticalListSortingStrategy}
        >
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ordered.map((list) => (
              <SortableListCard
                key={list.id}
                list={list}
                disabled={!canManage || pending}
                onEdit={() => setEditing(list)}
                onShare={() => setSharing(list)}
                onDelete={() => setDeleting(list)}
                shareCount={sharesByList[list.id]?.length ?? 0}
              />
            ))}

            {/* Create-card */}
            <li>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="flex h-full min-h-36 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-surface/50 p-4 text-muted transition hover:border-accent hover:bg-accent-soft/50 hover:text-accent"
              >
                <span className="grid size-9 place-items-center rounded-full border border-current">
                  <Plus className="size-4" aria-hidden />
                </span>
                <span className="text-sm font-semibold">New list</span>
                <span className="text-xs">Group your tasks anywhere</span>
              </button>
            </li>
          </ul>
        </SortableContext>
      </DndContext>

      <ListDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <ListDialog
        open={!!editing}
        list={editing}
        onClose={() => setEditing(null)}
      />
      <ShareDialog
        open={!!sharing}
        list={sharing}
        shares={sharing ? sharesByList[sharing.id] ?? [] : []}
        onClose={() => setSharing(null)}
      />

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) handleDelete(deleting);
        }}
        title="Delete this list?"
        body={
          <>
            <span className="font-medium text-ink">{deleting?.name}</span> and
            all {deleting?.counts.total ?? 0} of its tasks will be permanently
            deleted. This cannot be undone.
          </>
        }
        confirmLabel="Delete list"
      />
    </>
  );
}

function SortableListCard({
  list,
  disabled,
  onEdit,
  onShare,
  onDelete,
  shareCount,
}: {
  list: ListCardData & { ownerId: string };
  disabled: boolean;
  onEdit: () => void;
  onShare: () => void;
  onDelete: () => void;
  shareCount: number;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: list.id, disabled });

  const actions = (
    <>
      {!disabled && <ListDragHandle {...attributes} {...listeners} />}
      {!disabled && (
        <DropdownMenu label={`Actions for ${list.name}`}>
          <MenuItem onClick={onEdit}>
            <Pencil className="size-4" aria-hidden /> Edit list
          </MenuItem>
          <MenuItem onClick={onShare}>
            <Share2 className="size-4" aria-hidden /> Share
            {shareCount > 0 ? ` (${shareCount})` : ""}
          </MenuItem>
          <MenuItem danger onClick={onDelete}>
            <Trash className="size-4" aria-hidden /> Delete list
          </MenuItem>
        </DropdownMenu>
      )}
    </>
  );

  return (
    <ListCard
      list={list}
      actions={actions}
      liRef={setNodeRef}
      liStyle={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : undefined,
        zIndex: isDragging ? 10 : undefined,
        position: isDragging ? "relative" : undefined,
      }}
    />
  );
}
