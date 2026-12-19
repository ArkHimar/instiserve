import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
};

/** Friendly zero-state with optional illustration + call to action. */
export function EmptyState({
  title,
  description,
  icon,
  action,
  compact,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/60 text-center ${
        compact ? "gap-2 px-5 py-8" : "gap-3 px-6 py-12"
      }`}
    >
      <div
        aria-hidden
        className="grid size-11 place-items-center rounded-full bg-accent-soft text-accent"
      >
        {icon ?? <DefaultGlyph />}
      </div>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        {description ? (
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

function DefaultGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 6.5h16M4 12h10M4 17.5h7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
