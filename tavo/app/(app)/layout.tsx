import { requireUser } from "@/lib/auth";
import { getOwnLists, getPendingInvites, getToday } from "@/lib/queries";
import { AppShell } from "@/components/shell/AppShell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Signed-out visitors are sent to the login page.
  const user = await requireUser();

  const [lists, invites, today] = await Promise.all([
    getOwnLists(user.id),
    getPendingInvites(user.id),
    getToday(user.id, user.timezone),
  ]);

  return (
    <AppShell
      user={{ name: user.name, email: user.email }}
      quickLists={lists.slice(0, 5).map((l) => ({
        id: l.id,
        name: l.name,
        color: l.color,
      }))}
      todayCount={today.overdue.length + today.dueToday.length}
      pendingInvites={invites.length}
      listCount={lists.length}
    >
      {children}
    </AppShell>
  );
}
