import type { TavoItem, TavoList } from "@prisma/client";
import { db } from "@/lib/db";
import {
  endOfDayInTz,
  groupByCompletedDay,
  groupByDueDay,
  safeTimezone,
  startOfDayInTz,
  startOfWeekInTz,
  ymdInTz,
} from "@/lib/dates";
import { getListAccess, type ListAccess } from "@/lib/authz";

/**
 * Read helpers for server components.
 * Every query is scoped to the acting user: private lists are only ever
 * visible to their owner, and shared lists only to accepted invitees.
 */

export type ListCounts = { open: number; done: number; total: number };

export type ListWithCounts = TavoList & { counts: ListCounts };

async function countsFor(
  listIds: string[],
): Promise<Record<string, ListCounts>> {
  const map: Record<string, ListCounts> = {};
  for (const id of listIds) map[id] = { open: 0, done: 0, total: 0 };
  if (listIds.length === 0) return map;

  const grouped = await db.tavoItem.groupBy({
    by: ["listId", "status"],
    where: { listId: { in: listIds } },
    _count: true,
  });
  for (const row of grouped) {
    const counts = map[row.listId];
    if (!counts) continue;
    if (row.status === "DONE") counts.done = row._count;
    else counts.open = row._count;
    counts.total += row._count;
  }
  return map;
}

/** The user's own lists, ordered, with open/done counts. */
export async function getOwnLists(userId: string): Promise<ListWithCounts[]> {
  const lists = await db.tavoList.findMany({
    where: { ownerId: userId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
  const counts = await countsFor(lists.map((l) => l.id));
  return lists.map((l) => ({ ...l, counts: counts[l.id] }));
}

export type SharedListRow = {
  shareId: string;
  permission: "VIEW" | "EDIT";
  list: TavoList;
  owner: { id: string; email: string; name: string | null };
  counts: ListCounts;
};

/** Lists other people shared with the user (accepted invitations). */
export async function getSharedLists(
  userId: string,
): Promise<SharedListRow[]> {
  const shares = await db.listShare.findMany({
    where: { userId, acceptedAt: { not: null } },
    orderBy: { createdAt: "asc" },
    include: {
      list: { include: { owner: { select: { id: true, email: true, name: true } } } },
    },
  });
  const counts = await countsFor(shares.map((s) => s.listId));
  return shares.map((s) => ({
    shareId: s.id,
    permission: s.permission === "EDIT" ? "EDIT" : "VIEW",
    list: s.list,
    owner: s.list.owner,
    counts: counts[s.listId],
  }));
}

export type PendingInvite = {
  shareId: string;
  permission: "VIEW" | "EDIT";
  listName: string;
  listColor: string;
  owner: { email: string; name: string | null };
  createdAt: Date;
};

/** Invitations the user has not answered yet. */
export async function getPendingInvites(userId: string): Promise<PendingInvite[]> {
  const shares = await db.listShare.findMany({
    where: { userId, acceptedAt: null },
    orderBy: { createdAt: "desc" },
    include: {
      list: {
        select: {
          name: true,
          color: true,
          owner: { select: { email: true, name: true } },
        },
      },
    },
  });
  return shares.map((s) => ({
    shareId: s.id,
    permission: s.permission === "EDIT" ? "EDIT" : "VIEW",
    listName: s.list.name,
    listColor: s.list.color,
    owner: s.list.owner,
    createdAt: s.createdAt,
  }));
}

/** Full share roster for a list (owner's share dialog). */
export async function getListShares(listId: string): Promise<
  (ListShareRow & {
    user: { id: string; email: string; name: string | null };
  })[]
> {
  return db.listShare.findMany({
    where: { listId },
    orderBy: { createdAt: "asc" },
    include: { user: { select: { id: true, email: true, name: true } } },
  });
}

type ListShareRow = {
  id: string;
  permission: string;
  acceptedAt: Date | null;
  createdAt: Date;
};

/* ---------------------------------------------------------------- tasks */

export type TaskRowData = TavoItem & {
  list: { id: string; name: string; color: string; icon: string; ownerId: string };
  canEdit: boolean;
};

function taskSelect() {
  return {
    list: {
      select: { id: true, name: true, color: true, icon: true, ownerId: true },
    },
  } as const;
}

/** Display order: open tasks first (by position), then completed ones. */
export function sortForDisplay<T extends { status: string; position: number }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    if (a.status !== b.status) return a.status === "OPEN" ? -1 : 1;
    return a.position - b.position;
  });
}

/**
 * Every task the user can see (own lists + accepted shares), annotated with
 * per-row edit rights. This powers My Tasks / Today / Upcoming / Completed.
 */
export async function getAccessibleTasks(userId: string): Promise<TaskRowData[]> {
  const [items, shares] = await Promise.all([
    db.tavoItem.findMany({
      where: {
        list: {
          OR: [
            { ownerId: userId },
            { shares: { some: { userId, acceptedAt: { not: null } } } },
          ],
        },
      },
      include: taskSelect(),
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    db.listShare.findMany({
      where: { userId, acceptedAt: { not: null } },
      select: { listId: true, permission: true },
    }),
  ]);

  const permMap = new Map(shares.map((s) => [s.listId, s.permission]));
  return items.map((item) => ({
    ...item,
    canEdit: item.list.ownerId === userId || permMap.get(item.list.id) === "EDIT",
  }));
}

/**
 * Access + items for one list page.
 * Returns null when the list does not exist OR the caller has no accepted
 * share — the page then renders the standard 404 (no existence oracle).
 */
export async function getListBoard(
  userId: string,
  listId: string,
): Promise<{
  access: ListAccess;
  items: TaskRowData[];
  counts: ListCounts;
  shares: Awaited<ReturnType<typeof getListShares>>;
} | null> {
  const access = await getListAccess(listId, userId);
  if (!access) return null;

  const [rawItems, shares] = await Promise.all([
    db.tavoItem.findMany({
      where: { listId },
      include: taskSelect(),
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    access.role === "OWNER" ? getListShares(listId) : Promise.resolve([]),
  ]);

  const items = sortForDisplay(rawItems).map((item) => ({
    ...item,
    canEdit: access.permission === "EDIT",
  }));

  const counts: ListCounts = {
    open: items.filter((i) => i.status === "OPEN").length,
    done: items.filter((i) => i.status === "DONE").length,
    total: items.length,
  };

  return { access, items, counts, shares };
}

/* -------------------------------------------------------------- overview */

export type OverviewData = {
  stats: {
    open: number;
    dueToday: number;
    overdue: number;
    doneThisWeek: number;
    total: number;
    done: number;
    completionPct: number;
    doneToday: number;
  };
  focus: TaskRowData[];
  upcoming: { key: string; heading: string; items: TaskRowData[] }[];
  recentDone: TaskRowData[];
  topLists: ListWithCounts[];
  pendingInvites: number;
};

export async function getOverview(
  userId: string,
  timezone: string,
): Promise<OverviewData> {
  const tz = safeTimezone(timezone);
  const now = new Date();
  const [tasks, lists, invites] = await Promise.all([
    getAccessibleTasks(userId),
    getOwnLists(userId),
    getPendingInvites(userId),
  ]);

  const startToday = startOfDayInTz(now, tz);
  const endToday = endOfDayInTz(now, tz);
  const startWeek = startOfWeekInTz(now, tz);

  const open = tasks.filter((t) => t.status === "OPEN");
  const done = tasks.filter((t) => t.status === "DONE");

  const overdue = open
    .filter((t) => t.dueAt && t.dueAt < startToday)
    .sort((a, b) => (a.dueAt!.getTime() - b.dueAt!.getTime()));

  const dueToday = open
    .filter((t) => t.dueAt && t.dueAt >= startToday && t.dueAt <= endToday)
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime());

  const focus = [...overdue, ...dueToday].slice(0, 7);

  const upcomingRaw = open.filter(
    (t) => t.dueAt && t.dueAt > endToday && t.dueAt.getTime() < startToday.getTime() + 8 * 86_400_000,
  );
  const upcoming = groupByDueDay(upcomingRaw, tz, now, 8);

  const recentDone = done
    .filter((t) => t.completedAt)
    .sort((a, b) => b.completedAt!.getTime() - a.completedAt!.getTime())
    .slice(0, 5);

  const doneThisWeek = done.filter((t) => t.completedAt && t.completedAt >= startWeek).length;
  const doneTodayCount = done.filter(
    (t) => t.completedAt && t.completedAt >= startToday && t.completedAt <= endToday,
  ).length;

  const total = tasks.length;
  const doneCount = done.length;
  const completionPct = total === 0 ? 0 : Math.round((doneCount / total) * 100);

  return {
    stats: {
      open: open.length,
      dueToday: dueToday.length,
      overdue: overdue.length,
      doneThisWeek,
      total,
      done: doneCount,
      completionPct,
      doneToday: doneTodayCount,
    },
    focus,
    upcoming,
    recentDone,
    topLists: lists.slice(0, 4),
    pendingInvites: invites.length,
  };
}

/* -------------------------------------------------------- page datasets */

export type ExplorerData = {
  tasks: TaskRowData[];
  scopes: { id: string; name: string; color: string }[];
};

/** All tasks with list scope options (My Tasks page). */
export async function getExplorer(userId: string): Promise<ExplorerData> {
  const [tasks, ownLists, sharedLists] = await Promise.all([
    getAccessibleTasks(userId),
    getOwnLists(userId),
    getSharedLists(userId),
  ]);
  const scopes = [
    ...ownLists.map((l) => ({ id: l.id, name: l.name, color: l.color })),
    ...sharedLists.map((s) => ({
      id: s.list.id,
      name: s.list.name,
      color: s.list.color,
    })),
  ];
  return { tasks, scopes };
}

export type TodayData = {
  overdue: TaskRowData[];
  dueToday: TaskRowData[];
  doneToday: TaskRowData[];
};

export async function getToday(userId: string, timezone: string): Promise<TodayData> {
  const tz = safeTimezone(timezone);
  const now = new Date();
  const tasks = await getAccessibleTasks(userId);
  const startToday = startOfDayInTz(now, tz);
  const endToday = endOfDayInTz(now, tz);
  const today = ymdInTz(now, tz);

  const open = tasks.filter((t) => t.status === "OPEN");
  const overdue = open
    .filter((t) => t.dueAt && t.dueAt < startToday)
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime());
  const dueToday = open.filter(
    (t) => t.dueAt && ymdInTz(t.dueAt, tz) === today,
  );
  const doneToday = tasks
    .filter(
      (t) =>
        t.status === "DONE" &&
        t.completedAt &&
        t.completedAt >= startToday &&
        t.completedAt <= endToday,
    )
    .sort((a, b) => b.completedAt!.getTime() - a.completedAt!.getTime());

  return { overdue, dueToday, doneToday };
}

export type UpcomingData = {
  groups: { key: string; heading: string; items: TaskRowData[] }[];
  undatedOpen: number;
};

export async function getUpcoming(
  userId: string,
  timezone: string,
): Promise<UpcomingData> {
  const tz = safeTimezone(timezone);
  const now = new Date();
  const tasks = await getAccessibleTasks(userId);
  const endToday = endOfDayInTz(now, tz);

  const open = tasks.filter((t) => t.status === "OPEN");
  const dated = open.filter((t) => t.dueAt && t.dueAt > endToday);
  const groups = groupByDueDay(dated, tz, now, 21).map((group) => ({
    ...group,
    items: [...group.items].sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime()),
  }));

  return { groups, undatedOpen: open.filter((t) => !t.dueAt).length };
}

export type CompletedData = {
  groups: { key: string; heading: string; items: TaskRowData[] }[];
  total: number;
  todayCount: number;
};

export async function getCompleted(
  userId: string,
  timezone: string,
): Promise<CompletedData> {
  const tz = safeTimezone(timezone);
  const now = new Date();
  const tasks = await getAccessibleTasks(userId);
  const done = tasks.filter(
    (t): t is TaskRowData & { completedAt: Date } => t.status === "DONE" && !!t.completedAt,
  );
  const groups = groupByCompletedDay(done, tz, now);
  const todayCount =
    groups.find((g) => g.heading === "Today")?.items.length ?? 0;

  return { groups, total: done.length, todayCount };
}
