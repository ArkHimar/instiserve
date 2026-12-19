import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { Calendar, CircleCheck, Users } from "lucide-react";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Already signed in? Go straight to the workspace.
  const user = await getSessionUser();
  if (user) redirect("/");

  return (
    <div className="flex min-h-dvh bg-paper">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-accent lg:flex lg:w-[46%] lg:flex-col lg:justify-between lg:p-12 text-white">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.13]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, white 1.5px, transparent 1.5px), radial-gradient(circle at 80% 60%, white 1.5px, transparent 1.5px)",
          backgroundSize: "34px 34px",
          }}
        />
        <div
          aria-hidden
          className="absolute -right-32 -bottom-40 size-96 rounded-full bg-white/10 blur-3xl"
        />

        <div className="relative">
          <p className="text-3xl font-bold tracking-tight">
            Tavo<span className="text-white/60">.</span>
          </p>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl leading-tight font-bold tracking-tight">
            Make every
            <br />
            task count.
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-white/85">
            A calm place to turn intentions into action — lists, due dates,
            progress and lightweight sharing, synced across your devices.
          </p>

          <ul className="mt-10 space-y-4 text-sm font-medium text-white/90">
            <li className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-lg bg-white/15">
                <Calendar className="size-4.5" aria-hidden />
              </span>
              Due dates, priorities and Today / Upcoming views
            </li>
            <li className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-lg bg-white/15">
                <CircleCheck className="size-4.5" aria-hidden />
              </span>
              Clear progress — see what&apos;s open, done and overdue
            </li>
            <li className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-lg bg-white/15">
                <Users className="size-4.5" aria-hidden />
              </span>
              Share a list as viewer or editor — permissions enforced
            </li>
          </ul>
        </div>

        <p className="relative text-sm text-white/70">
          Private by design. Your data belongs to you.
        </p>
      </aside>

      {/* Form side */}
      <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <p className="text-2xl font-bold tracking-tight">
              Tavo<span className="text-accent">.</span>
            </p>
            <p className="mt-1 text-sm text-muted">
              Make every task count.
            </p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
