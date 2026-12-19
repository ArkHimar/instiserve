"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Share2, Trash } from "lucide-react";
import { deleteListAction } from "@/actions/lists";
import { ListDialog } from "@/components/lists/ListDialog";
import { ShareDialog } from "@/components/lists/ShareDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import type { ListCardData } from "@/components/lists/ListCard";
import type { ListShareRow } from "@/components/lists/types";

/** Owner-only header actions: edit, share and delete (with confirmation). */
export function ListToolbar({
  list,
  shares,
}: {
  list: ListCardData;
  shares: ListShareRow[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleDelete = () => {
    startTransition(async () => {
      const res = await deleteListAction(list.id);
      if (res?.error) {
        setDeleteOpen(false);
        toast.error(res.error);
        router.refresh();
      }
      // success → server redirect to /lists
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setEditOpen(true)}
        >
          <Pencil className="size-3.5" aria-hidden />
          Edit
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setShareOpen(true)}
        >
          <Share2 className="size-3.5" aria-hidden />
          Share
          {shares.length > 0 && (
            <span className="chip border-none bg-accent-soft px-1.5 py-0 text-accent">
              {shares.length}
            </span>
          )}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm !text-danger hover:!bg-danger-soft"
          onClick={() => setDeleteOpen(true)}
        >
          <Trash className="size-3.5" aria-hidden />
          Delete
        </button>
      </div>

      <ListDialog open={editOpen} list={list} onClose={() => setEditOpen(false)} />
      <ShareDialog
        open={shareOpen}
        list={list}
        shares={shares}
        onClose={() => setShareOpen(false)}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete this list?"
        body={
          <>
            <span className="font-medium text-ink">{list.name}</span> and all of
            its tasks ({list.counts.total}) will be permanently deleted, along
            with any sharing links. This cannot be undone.
          </>
        }
        confirmLabel={pending ? "Deleting…" : "Delete list"}
      />
    </>
  );
}
