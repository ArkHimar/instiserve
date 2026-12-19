import { TaskRow, type TaskRowItem } from "@/components/tasks/TaskRow";

/** Plain (non-draggable) task list used by Today / Upcoming / Completed / Overview. */
export function TaskItems({
  items,
  timezone,
  showList = false,
  showPriority = true,
}: {
  items: TaskRowItem[];
  timezone: string;
  showList?: boolean;
  showPriority?: boolean;
}) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <TaskRow
          key={item.id}
          item={item}
          timezone={timezone}
          showList={showList}
          showPriority={showPriority}
        />
      ))}
    </ul>
  );
}
