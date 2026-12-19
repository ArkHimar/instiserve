"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ListDialog } from "@/components/lists/ListDialog";

/** “New list” button that opens the create-list dialog (Overview, My Lists). */
export function NewListButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={className ?? "btn btn-primary"}
        onClick={() => setOpen(true)}
      >
        <Plus className="size-4" aria-hidden />
        New list
      </button>
      <ListDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
