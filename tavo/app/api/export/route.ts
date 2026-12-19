import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

/**
 * Personal data export (Settings → Data & privacy).
 * Returns everything stored for the signed-in user as JSON.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [profile, lists, sharedWithMe, sessions] = await Promise.all([
    db.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        name: true,
        timezone: true,
        theme: true,
        weeklyDigest: true,
        createdAt: true,
        updatedAt: true,
        // passwordHash intentionally excluded
      },
    }),
    db.tavoList.findMany({
      where: { ownerId: user.id },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      include: {
        items: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
        shares: {
          select: {
            id: true,
            permission: true,
            acceptedAt: true,
            createdAt: true,
            user: { select: { email: true, name: true } },
          },
        },
      },
    }),
    db.listShare.findMany({
      where: { userId: user.id, acceptedAt: { not: null } },
      include: {
        list: { select: { id: true, name: true, color: true, icon: true } },
      },
    }),
    db.session.count({ where: { userId: user.id } }),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Tavo",
    profile,
    lists,
    sharedWithMe,
    activeSessions: sessions,
  };

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="tavo-export-${stamp}.json"`,
      "cache-control": "no-store",
    },
  });
}
