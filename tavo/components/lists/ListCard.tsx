"use client";

import Link from "next/link";
import { GripVertical } from "lucide-react";
import { colorStyles, type ColorStyles } from "@/components/lists/listMeta";
import { ListIcon } from "@/components/lists/listIcons";
import type { ReactNode } from "react";

export type ListCardData = {
  id: string;
  name: string;
  description: string | null;
  color: string;
  icon: string;
  counts: { open: number; done: number; total: number };
};

type ListCardProps = {
  list: ListCardData;
  /** Badge shown instead of progress details (e.g. permission for shared lists). */
  badge?: ReactNode;
  /** Right-side slot (menu / dnd handle). */
  actions?: ReactNode;
  href?: string;
  liRef?: React.Ref<HTMLLIElement>;
  liStyle?: React.CSSProperties;
};

/** A list summary card: icon, name, open count and a progress bar. */
export function ListCard({
  list,
  badge,
  actions,
  href,
  liRef,
  liStyle,
}: ListCardProps) {
  const styles: ColorStyles = colorStyles(list.color);
  const pct =
    list.counts.total === 0
      ? 0
      : Math.round((list.counts.done / list.counts.total) * 100);

  return (
    <li
      ref={liRef}
      style={liStyle}
      className="group relative rounded-2xl border border-line bg-surface p-4 shadow-card transition hover:border-line-strong"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${styles.chip}`}
        >
          <ListIcon iconKey={list.icon} className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={href ?? `/lists/${list.id}`}
              className="min-w-0 rounded-md text-[0.95rem] font-semibold tracking-tight hover:underline"
            >
              <span className="line-clamp-1">{list.name}</span>
            </Link>
            <div className="flex shrink-0 items-center gap-1">{actions}</div>
          </div>

          {list.description ? (
            <p className="mt-0.5 line-clamp-2 text-xs text-muted">
              {list.description}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
            <span className="font-medium text-ink-soft">
              {list.counts.open} open
              <span className="text-muted"> · {list.counts.done} done</span>
            </span>
            {badge}
            {list.counts.total > 0 && (
              <span className="text-muted">{pct}%</span>
            )}
          </div>

          {list.counts.total > 0 && (
            <div
              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${list.name} completion`}
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${styles.bar}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/** Drag handle for a list card (keyboard-operable). */
export function ListDragHandle(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="mt-0.5 cursor-grab touch-none rounded-md p-1 text-muted opacity-0 transition group-hover:opacity-100 hover:bg-surface-2 hover:text-ink focus-visible:opacity-100 active:cursor-grabbing"
      aria-label="Reorder list"
      title="Drag to reorder — or keyboard: focus, press Space, arrow keys, Space"
      {...props}
    >
      <GripVertical className="size-4" aria-hidden />
    </button>
  );
}
