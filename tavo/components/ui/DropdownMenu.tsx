"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type DropdownMenuProps = {
  /** Accessible label for the trigger button. */
  label: string;
  children: ReactNode;
  trigger?: ReactNode;
  align?: "left" | "right";
};

/**
 * Minimal accessible menu: aria-haspopup, Escape, click-outside, arrow keys.
 * Activating a menu item closes the menu automatically (capture phase);
 * Escape returns focus to the trigger, click-outside does not.
 */
export function DropdownMenu({
  label,
  children,
  trigger,
  align = "right",
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const refocusRef = useRef(false);

  // Restore focus after keyboard/menu-item dismissal (effect — refs are fine).
  useEffect(() => {
    if (open || !refocusRef.current) return;
    refocusRef.current = false;
    triggerRef.current?.focus();
  }, [open]);

  const close = useCallback(() => {
    refocusRef.current = true;
    setOpen(false);
  }, []);
  const dismiss = useCallback(() => setOpen(false), []);

  // click outside / Escape
  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) dismiss();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close, dismiss]);

  // focus first item when opened
  useEffect(() => {
    if (!open) return;
    const first = menuRef.current?.querySelector<HTMLElement>("[role='menuitem']");
    const id = window.setTimeout(() => first?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open]);

  const onMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? [],
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === "ArrowDown"
        ? items[(index + 1) % items.length]
        : items[(index - 1 + items.length) % items.length];
    next?.focus();
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        className="btn-icon btn"
        onClick={() => setOpen((v) => !v)}
      >
        {trigger ?? (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden
          >
            <circle cx="12" cy="5" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="12" cy="19" r="1.8" />
          </svg>
        )}
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          onKeyDown={onMenuKeyDown}
          onClickCapture={(e) => {
            // Any menu-item activation dismisses the menu.
            if ((e.target as Element).closest("[role='menuitem']")) close();
          }}
          className={`absolute z-50 mt-1 min-w-44 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-pop animate-pop ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  onClick,
  children,
  danger,
}: {
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm font-medium transition-colors ${
        danger
          ? "text-danger hover:bg-danger-soft"
          : "text-ink-soft hover:bg-surface-2 hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
