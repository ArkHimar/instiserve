import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Eye, Lock, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getListBoard } from "@/lib/queries";
import { colorStyles } from "@/components/lists/listMeta";
import { ListIcon } from "@/components/lists/listIcons";
import { ListToolbar } from "@/components/lists/ListToolbar";
import { ListDetailBoard } from "@/components/tasks/ListDetailBoard";

export const metadata: Metadata = { title: "List" };

export default async function ListDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  // Missing AND foreign list IDs behave identically (IDOR protection):
  // no access → standard 404, never a "forbidden" oracle.
  const board = await getListBoard(user.id, id);
  if (!board) notFound();

  const { access, items, counts, shares } = board;
  const list = access.list;
  const styles = colorStyles(list.color);
  const canManage = access.role === "OWNER";
  const canEdit = access.permission === "EDIT";

  const acceptedShares = shares.filter((s) => s.acceptedAt);
  const sharedWithCount = acceptedShares.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="space-y-4">
        <Link
          href="/lists"
          className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"
        >
          <ChevronLeft className="size-4" aria-hidden />
          My Lists
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <span
              aria-hidden
              className={`grid size-12 shrink-0 place-items-center rounded-2xl ${styles.chip}`}
            >
              <ListIcon iconKey={list.icon} className="size-6" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-baseline sm:text-3xl">
                  {list.name}
                </h1>
                <span
                  className={`chip border ${
                    canManage
                      ? "border-accent/30 bg-accent-soft text-accent"
                      : canEdit
                        ? "border-success/30 bg-success-soft text-success"
                        : "border-line bg-surface-2 text-muted"
                  }`}
                >
                  {canManage ? (
                    <>
                      <Lock className="size-3" aria-hidden /> Owner
                    </>
                  ) : canEdit ? (
                    <>
                      <Users className="size-3" aria-hidden /> Editor
                    </>
                  ) : (
                    <>
                      <Eye className="size-3" aria-hidden /> Viewer
                    </>
                  )}
                </span>
              </div>
              {list.description && (
                <p className="mt-1 max-w-xl text-sm text-muted">{list.description}</p>
              )}
              <p className="mt-1.5 text-sm text-ink-soft">
                <span className="font-semibold">{counts.open} open</span>
                <span className="text-muted">
                  {" "}
                  · {counts.done} done · {counts.total} total
                </span>
                {sharedWithCount > 0 && (
                  <span className="text-muted">
                    {" "}
                    · shared with {sharedWithCount}
                  </span>
                )}
              </p>
            </div>
          </div>

          {canManage && (
            <ListToolbar
              list={{
                id: list.id,
                name: list.name,
                description: list.description,
                color: list.color,
                icon: list.icon,
                counts,
              }}
              shares={shares}
            />
          )}
        </div>

        {!canEdit && (
          <p className="rounded-xl border border-dashed border-line-strong bg-surface/70 px-4 py-2.5 text-sm text-muted">
            <span className="font-semibold text-ink">View-only access.</span>{" "}
            The owner shared this list with you — you can read every task but
            not change it.
          </p>
        )}
      </header>

      <ListDetailBoard
        list={{ id: list.id, name: list.name }}
        items={items}
        timezone={user.timezone}
        canEdit={canEdit}
      />
    </div>
  );
}
