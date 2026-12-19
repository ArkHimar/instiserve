import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Mail, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getPendingInvites, getSharedLists } from "@/lib/queries";
import { ListCard } from "@/components/lists/ListCard";
import { InviteActions } from "@/components/lists/InviteActions";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Shared with me" };

export default async function SharedPage() {
  const user = await requireUser();
  const [invites, shared] = await Promise.all([
    getPendingInvites(user.id),
    getSharedLists(user.id),
  ]);

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Shared with me
        </h1>
        <p className="mt-1 text-sm text-muted">
          Lists other people share with you, plus invitations waiting for an
          answer.
        </p>
      </header>

      {/* Pending invitations */}
      <section aria-labelledby="invites-heading" className="space-y-3">
        <h2 id="invites-heading" className="section-title">
          Pending invitations · {invites.length}
        </h2>

        {invites.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-strong bg-surface/60 px-4 py-3 text-sm text-muted">
            No invitations waiting. When someone shares a list with{" "}
            <span className="font-medium text-ink">{user.email}</span>, it
            appears here first.
          </p>
        ) : (
          <ul className="space-y-3">
            {invites.map((invite) => (
              <li
                key={invite.shareId}
                className="card flex flex-wrap items-center gap-4 p-4"
              >
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-xl bg-warn-soft text-warn"
                >
                  <Mail className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">
                      {invite.owner.name?.trim() || invite.owner.email}
                    </span>{" "}
                    invited you to{" "}
                    <span className="font-semibold">{invite.listName}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    As {invite.permission === "EDIT" ? "an editor — can add, edit and reorder tasks" : "a viewer — can read tasks"}{" "}
                    · {new Date(invite.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <InviteActions shareId={invite.shareId} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Accepted shared lists */}
      <section aria-labelledby="lists-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="lists-heading" className="section-title">
            Shared lists · {shared.length}
          </h2>
        </div>

        {shared.length === 0 ? (
          <EmptyState
            title="Nothing shared yet"
            description="Ask a friend to share one of their lists with you — or share yours from any list page."
            icon={<Users className="size-5" />}
            action={
              <Link href="/lists" className="btn btn-outline btn-sm">
                Go to My Lists
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {shared.map((row) => (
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
        )}
      </section>
    </div>
  );
}
