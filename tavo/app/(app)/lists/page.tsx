import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  getListShares,
  getOwnLists,
  getPendingInvites,
  getSharedLists,
} from "@/lib/queries";
import { ListsBoard } from "@/components/lists/ListsBoard";
import { ListCard } from "@/components/lists/ListCard";
import { NewListButton } from "@/components/lists/NewListButton";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "My Lists" };

export default async function ListsPage() {
  const user = await requireUser();
  const [ownLists, sharedLists, invites] = await Promise.all([
    getOwnLists(user.id),
    getSharedLists(user.id),
    getPendingInvites(user.id),
  ]);

  // Share roster per list (for the share dialog on each card).
  const shareRows = await Promise.all(ownLists.map((l) => getListShares(l.id)));
  const sharesByList: Record<string, Awaited<ReturnType<typeof getListShares>>> = {};
  ownLists.forEach((list, i) => {
    sharesByList[list.id] = shareRows[i];
  });

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My Lists</h1>
          <p className="mt-1 text-sm text-muted">
            {ownLists.length > 0
              ? `${ownLists.length} list${ownLists.length === 1 ? "" : "s"} — drag the handle to reorder.`
              : "Group related tasks into lists — work, errands, study, anything."}
          </p>
        </div>
        <NewListButton />
      </header>

      {invites.length > 0 && (
        <Link
          href="/shared"
          className="flex items-center gap-3 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm font-medium text-warn transition hover:brightness-95"
        >
          <Users className="size-4 shrink-0" aria-hidden />
          {invites.length} pending invitation{invites.length === 1 ? "" : "s"} waiting for your answer.
          <ArrowRight className="ml-auto size-4" aria-hidden />
        </Link>
      )}

      {ownLists.length === 0 && sharedLists.length === 0 ? (
        <EmptyState
          title="Create your first list"
          description="Lists keep related tasks together. Name one, add a task — you're set."
          action={<NewListButton className="btn btn-primary btn-sm" />}
        />
      ) : (
        <ListsBoard
          lists={ownLists}
          sharesByList={sharesByList}
          canManage
        />
      )}

      {sharedLists.length > 0 && (
        <section aria-labelledby="shared-preview" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="shared-preview" className="section-title">
              Shared with me · {sharedLists.length}
            </h2>
            <Link href="/shared" className="text-xs font-semibold text-accent hover:underline">
              Manage
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {sharedLists.slice(0, 4).map((row) => (
              <ListCard
                key={row.shareId}
                list={{
                  id: row.list.id,
                  name: row.list.name,
                  description: row.list.description,
                  color: row.list.color,
                  icon: row.list.icon,
                  counts: row.counts,
                }}
                href={`/lists/${row.list.id}`}
                badge={
                  <span className="chip border border-line bg-surface text-muted">
                    {row.permission === "EDIT" ? "Can edit" : "View only"} ·{" "}
                    {row.owner.name?.trim() || row.owner.email}
                  </span>
                }
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
