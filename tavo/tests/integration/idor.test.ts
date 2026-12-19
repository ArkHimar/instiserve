import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError, getListAccess } from "@/lib/authz";
import {
  clearCompleted,
  createItem,
  deleteItem,
  reorderItems,
  setItemStatus,
  toggleItem,
  updateItem,
} from "@/services/items";
import { createList, deleteList, reorderLists, updateList } from "@/services/lists";
import {
  acceptShare,
  declineShare,
  inviteToShare,
  revokeShare,
  setSharePermission,
} from "@/services/shares";
import { registerUser } from "@/services/auth";
import { getAccessibleTasks, getListBoard } from "@/lib/queries";
import { resetDatabase } from "./helpers";

/**
 * ── The mandatory security test from the PRD ──────────────────────────────
 * Account B must not be able to read, edit, reorder or delete Account A's
 * private data by changing an ID, URL or request payload.
 */

let alice: string;
let bob: string;
let carol: string;
let aliceList: string;
let aliceItem: string;
let bobList: string;

beforeEach(async () => {
  await resetDatabase();

  alice = (
    await registerUser({ name: "Alice", email: "alice@test.dev", password: "password123" })
  ).id;
  bob = (
    await registerUser({ name: "Bob", email: "bob@test.dev", password: "password123" })
  ).id;
  carol = (
    await registerUser({ name: "Carol", email: "carol@test.dev", password: "password123" })
  ).id;

  aliceList = (
    await createList(alice, {
      name: "Alice private",
      description: null,
      color: "indigo",
      icon: "list",
    })
  ).id;
  aliceItem = (
    await createItem(alice, aliceList, {
      title: "Alice secret task",
      description: "do not leak",
      priority: "HIGH",
      dueAt: null,
    })
  ).id;

  bobList = (
    await createList(bob, {
      name: "Bob private",
      description: null,
      color: "emerald",
      icon: "list",
    })
  ).id;
});

const input = (
  over: Partial<{
    title: string;
    description: string | null;
    priority: string;
    dueAt: Date | null;
  }> = {},
) => ({
  title: "Updated title",
  description: null,
  priority: "MEDIUM",
  dueAt: null,
  ...over,
});

const listInput = (name: string) => ({
  name,
  description: null,
  color: "indigo",
  icon: "list",
});

async function expectCode(fn: () => Promise<unknown>, code: string): Promise<void> {
  await expect(fn()).rejects.toBeInstanceOf(AppError);
  try {
    await fn();
  } catch (e) {
    expect((e as AppError).code).toBe(code);
  }
}

describe("IDOR: a foreign account cannot touch private data", () => {
  it("cannot even discover the list (null access ⇒ 404 behaviour)", async () => {
    expect(await getListAccess(aliceList, bob)).toBeNull();
    expect(await getListBoard(bob, aliceList)).toBeNull();
  });

  it("cannot read tasks through the cross-list query", async () => {
    const seen = await getAccessibleTasks(bob);
    expect(seen.some((t) => t.list.id === aliceList)).toBe(false);
    expect(seen.some((t) => t.title === "Alice secret task")).toBe(false);
  });

  it("cannot rename or delete the list", async () => {
    await expectCode(() => updateList(bob, aliceList, listInput("hijacked")), "NOT_FOUND");
    await expectCode(() => deleteList(bob, aliceList), "NOT_FOUND");

    const still = await db.tavoList.findUnique({ where: { id: aliceList } });
    expect(still?.name).toBe("Alice private");
  });

  it("cannot create, edit, complete, reopen or delete tasks", async () => {
    await expectCode(() => createItem(bob, aliceList, input()), "NOT_FOUND");
    await expectCode(() => updateItem(bob, aliceItem, input()), "NOT_FOUND");
    await expectCode(() => toggleItem(bob, aliceItem), "NOT_FOUND");
    await expectCode(() => setItemStatus(bob, aliceItem, true), "NOT_FOUND");
    await expectCode(() => deleteItem(bob, aliceItem), "NOT_FOUND");
    await expectCode(() => clearCompleted(bob, aliceList), "NOT_FOUND");

    const item = await db.tavoItem.findUnique({ where: { id: aliceItem } });
    expect(item?.title).toBe("Alice secret task");
    expect(item?.status).toBe("OPEN");
    expect(await db.tavoItem.count({ where: { listId: aliceList } })).toBe(1);
  });

  it("cannot reorder by passing foreign IDs in a payload", async () => {
    // Alice has two items so a reorder is meaningful
    const second = await createItem(alice, aliceList, input({ title: "Second" }));
    const before = await db.tavoItem.findMany({
      where: { listId: aliceList },
      orderBy: { position: "asc" },
      select: { id: true, position: true },
    });

    // Bob reorders Alice's list using HER item IDs (tampered payload)
    await expectCode(
      () => reorderItems(bob, aliceList, [second.id, aliceItem], []),
      "NOT_FOUND",
    );

    const after = await db.tavoItem.findMany({
      where: { listId: aliceList },
      orderBy: { position: "asc" },
      select: { id: true, position: true },
    });
    expect(after).toEqual(before);
  });

  it("cannot smuggle a foreign list ID into its own reorder", async () => {
    const aliceSecond = await createItem(alice, aliceList, input({ title: "S2" }));
    const bobItem = await createItem(bob, bobList, input({ title: "B1" }));

    // Bob's payload smuggles Alice's item IDs — they are filtered out and
    // never touched; only Bob's own items can be reordered.
    await reorderItems(bob, bobList, [aliceSecond.id, aliceItem, bobItem.id], []);

    // …and Alice's positions are untouched either way
    const alicePos = await db.tavoItem.findMany({
      where: { listId: aliceList },
      orderBy: { position: "asc" },
      select: { id: true },
    });
    expect(alicePos.map((i) => i.id)).toEqual([aliceItem, aliceSecond.id]);
  });

  it("reorderLists ignores foreign IDs and keeps their order stable", async () => {
    const before = await db.tavoList.findFirst({
      where: { id: aliceList },
      select: { position: true },
    });

    // Bob sends a payload containing Alice's list ID plus his own
    await reorderLists(bob, [aliceList, bobList]);

    const after = await db.tavoList.findFirst({
      where: { id: aliceList },
      select: { position: true },
    });
    expect(after?.position).toBe(before?.position);
    // Alice sees nothing change in her ordering query either
    const seen = await db.tavoList.findMany({
      where: { ownerId: alice },
      orderBy: { position: "asc" },
      select: { id: true },
    });
    expect(seen.map((l) => l.id)).toEqual([aliceList]);
  });

  it("treats an empty/unknown user id as no access at all", async () => {
    expect(await getListAccess(aliceList, "")).toBeNull();
    expect(await getListAccess(aliceList, "not-a-user")).toBeNull();
  });
});

describe("Sharing: permissions are enforced on the server", () => {
  it("pending invitation grants NO access until accepted", async () => {
    await inviteToShare(alice, aliceList, { email: "bob@test.dev", permission: "EDIT" });

    expect(await getListAccess(aliceList, bob)).toBeNull(); // pending
    await expectCode(() => createItem(bob, aliceList, input()), "NOT_FOUND");

    // Bob accepts → editor access
    const share = await db.listShare.findFirst({ where: { userId: bob } });
    await acceptShare(bob, share!.id);
    const access = await getListAccess(aliceList, bob);
    expect(access).toMatchObject({ role: "COLLABORATOR", permission: "EDIT" });

    await expect(createItem(bob, aliceList, input({ title: "Bob's addition" }))).resolves
      .toBeTruthy();
  });

  it("declining removes the invitation", async () => {
    await inviteToShare(alice, aliceList, { email: "bob@test.dev", permission: "VIEW" });
    const share = await db.listShare.findFirst({ where: { userId: bob } });
    await declineShare(bob, share!.id);
    expect(await getListAccess(aliceList, bob)).toBeNull();
    expect(await db.listShare.count()).toBe(0);
  });

  it("VIEW permission: read-only — writes are rejected", async () => {
    await inviteToShare(alice, aliceList, { email: "bob@test.dev", permission: "VIEW" });
    const share = await db.listShare.findFirst({ where: { userId: bob } });
    await acceptShare(bob, share!.id);

    expect(await getListAccess(aliceList, bob)).toMatchObject({ permission: "VIEW" });
    expect((await getListBoard(bob, aliceList))?.items).toHaveLength(1);

    // every mutation path refuses with FORBIDDEN (not NOT_FOUND — Bob may read)
    await expectCode(() => createItem(bob, aliceList, input()), "FORBIDDEN");
    await expectCode(() => updateItem(bob, aliceItem, input()), "FORBIDDEN");
    await expectCode(() => toggleItem(bob, aliceItem), "FORBIDDEN");
    await expectCode(() => deleteItem(bob, aliceItem), "FORBIDDEN");
    await expectCode(() => clearCompleted(bob, aliceList), "FORBIDDEN");
    await expectCode(
      () => reorderItems(bob, aliceList, [aliceItem], []),
      "FORBIDDEN",
    );

    // …and view-only still cannot manage the list itself
    await expectCode(() => deleteList(bob, aliceList), "FORBIDDEN");
    await expectCode(() => updateList(bob, aliceList, listInput("bob was here")), "FORBIDDEN");
    await expectCode(
      () => inviteToShare(bob, aliceList, { email: "carol@test.dev", permission: "VIEW" }),
      "FORBIDDEN",
    );
  });

  it("EDIT permission: task CRUD works but ownership stays with Alice", async () => {
    await inviteToShare(alice, aliceList, { email: "bob@test.dev", permission: "EDIT" });
    const share = await db.listShare.findFirst({ where: { userId: bob } });
    await acceptShare(bob, share!.id);

    // task operations allowed
    const created = await createItem(bob, aliceList, input({ title: "Editor task" }));
    await updateItem(bob, created.id, input({ title: "Editor task v2" }));
    await toggleItem(bob, created.id);
    expect(
      (await db.tavoItem.findUnique({ where: { id: created.id } }))?.status,
    ).toBe("DONE");

    // ownership operations still forbidden
    await expectCode(() => deleteList(bob, aliceList), "FORBIDDEN");
    await expectCode(
      () => setSharePermission(bob, share!.id, "VIEW"),
      "FORBIDDEN",
    );
    await expectCode(() => revokeShare(bob, share!.id), "FORBIDDEN");
  });

  it("only the invitee can accept/decline their own invitation", async () => {
    await inviteToShare(alice, aliceList, { email: "bob@test.dev", permission: "VIEW" });
    const share = await db.listShare.findFirst({ where: { userId: bob } });

    await expectCode(() => acceptShare(carol, share!.id), "NOT_FOUND");
    await expectCode(() => declineShare(carol, share!.id), "NOT_FOUND");
    expect(await getListAccess(aliceList, carol)).toBeNull();
  });

  it("cannot invite yourself or unknown emails", async () => {
    await expectCode(
      () => inviteToShare(alice, aliceList, { email: "alice@test.dev", permission: "VIEW" }),
      "CONFLICT",
    );
    await expectCode(
      () => inviteToShare(alice, aliceList, { email: "ghost@test.dev", permission: "VIEW" }),
      "NOT_FOUND",
    );
    // duplicate invite refreshes permission instead of forking rows
    await inviteToShare(alice, aliceList, { email: "bob@test.dev", permission: "VIEW" });
    await inviteToShare(alice, aliceList, { email: "bob@test.dev", permission: "EDIT" });
    expect(await db.listShare.count({ where: { listId: aliceList } })).toBe(1);
    expect(
      (await db.listShare.findFirst({ where: { userId: bob } }))?.permission,
    ).toBe("EDIT");
  });

  it("sharing is bidirectional and scoped: Bob's own data is safe too", async () => {
    await inviteToShare(alice, aliceList, { email: "bob@test.dev", permission: "EDIT" });
    const share = await db.listShare.findFirst({ where: { userId: bob } });
    await acceptShare(bob, share!.id);

    // Alice can see Bob's private list? NO — she was never invited to it
    expect(await getListAccess(bobList, alice)).toBeNull();
    const aliceView = await getAccessibleTasks(alice);
    expect(aliceView.some((t) => t.list.id === bobList)).toBe(false);
    expect(aliceView.some((t) => t.list.id === aliceList)).toBe(true);
  });
});
