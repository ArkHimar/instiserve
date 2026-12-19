import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getExplorer } from "@/lib/queries";
import { TaskExplorer } from "@/components/tasks/TaskExplorer";

export const metadata: Metadata = { title: "My Tasks" };

export default async function MyTasksPage() {
  const user = await requireUser();
  const { tasks, scopes } = await getExplorer(user.id);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My Tasks</h1>
        <p className="mt-1 text-sm text-muted">
          Every task you can see — yours and shared with you — with search,
          filters and sorting.
        </p>
      </header>

      <TaskExplorer
        tasks={tasks}
        scopes={scopes}
        timezone={user.timezone}
      />
    </div>
  );
}
