"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import {
  Calendar,
  CircleCheck,
  House,
  ListTodo,
  LogOut,
  Notebook,
  Settings,
  Users,
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { colorStyles } from "@/components/lists/listMeta";
import { ThemeToggle } from "@/components/shell/ThemeToggle";

type NavUser = { name: string | null; email: string };
type QuickList = { id: string; name: string; color: string };

type SidebarProps = {
  user: NavUser;
  quickLists: QuickList[];
  todayCount: number;
  pendingInvites: number;
  listCount: number;
  /** Drawer visibility on mobile. */
  open: boolean;
  onClose: () => void;
};

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname === "";
  return pathname === href || pathname.endsWith(href);
}

export function Sidebar({
  user,
  quickLists,
  todayCount,
  pendingInvites,
  listCount,
  open,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();

  // Close the mobile drawer whenever navigation happens.
  useEffect(() => {
    onClose();
  }, [pathname, onClose]);

  // Escape closes the drawer.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const displayName = user.name?.trim() || user.email.split("@")[0];
  const initials = (displayName[0] ?? "?").toUpperCase();

  const navItem = (
    href: string,
    label: string,
    Icon: typeof House,
    badge?: ReactNode,
  ) => (
    <li>
      <Link
        href={href}
        className="nav-link"
        aria-current={isActive(pathname, href) ? "page" : undefined}
      >
        <Icon className="size-[18px] shrink-0" aria-hidden />
        <span className="flex-1">{label}</span>
        {badge}
      </Link>
    </li>
  );

  return (
    <>
      {/* One nav element — fixed rail on desktop, sliding drawer on mobile. */}
      <nav
        aria-label="Main"
        className={`fixed inset-y-0 left-0 z-40 w-[17.5rem] max-w-[85vw] border-r border-line bg-surface transition-transform duration-200 lg:w-64 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col">
          {/* Brand */}
          <div className="flex items-center justify-between px-5 pt-5 pb-4">
            <Link
              href="/"
              className="text-xl font-bold tracking-tight"
              aria-label="Tavo home"
            >
              Tavo<span className="text-accent">.</span>
            </Link>
            <div className="lg:hidden">
              <ThemeToggle />
            </div>
          </div>

          {/* Primary navigation */}
          <div className="flex-1 overflow-y-auto px-3 pb-4">
            <ul className="space-y-0.5">
              {navItem("/", "Overview", House)}
              {navItem("/tasks", "My Tasks", ListTodo)}
              {navItem(
                "/today",
                "Today",
                Calendar,
                todayCount > 0 ? (
                  <span
                    className="chip border-none bg-accent px-1.5 py-0.5 text-[0.68rem] text-accent-fg"
                    aria-label={`${todayCount} tasks need attention`}
                  >
                    {todayCount}
                  </span>
                ) : undefined,
              )}
              {navItem("/upcoming", "Upcoming", Calendar)}
              {navItem("/completed", "Completed", CircleCheck)}
            </ul>

            <div className="mt-6 mb-2 flex items-center justify-between px-3">
              <span className="section-title">Lists</span>
              <Link
                href="/lists"
                className="text-xs font-semibold text-accent hover:underline"
              >
                {listCount} total
              </Link>
            </div>
            <ul className="space-y-0.5">
              <li>
                <Link
                  href="/lists"
                  className="nav-link"
                  aria-current={isActive(pathname, "/lists") ? "page" : undefined}
                >
                  <Notebook className="size-[18px] shrink-0" aria-hidden />
                  <span className="flex-1">My Lists</span>
                </Link>
              </li>
              {quickLists.map((list) => {
                const styles = colorStyles(list.color);
                return (
                  <li key={list.id}>
                    <Link
                      href={`/lists/${list.id}`}
                      className="nav-link !py-[0.45rem]"
                    >
                      <span
                        className={`size-2.5 shrink-0 rounded-full ${styles.dot}`}
                        aria-hidden
                      />
                      <span className="truncate">{list.name}</span>
                    </Link>
                  </li>
                );
              })}
              {quickLists.length === 0 && (
                <li className="px-3 py-1.5 text-xs text-muted">
                  No lists yet — create your first one.
                </li>
              )}
            </ul>

            <div className="mt-6 mb-2 px-3">
              <span className="section-title">Collaborate</span>
            </div>
            <ul className="space-y-0.5">
              {navItem(
                "/shared",
                "Shared with me",
                Users,
                pendingInvites > 0 ? (
                  <span
                    className="chip border-none bg-warn px-1.5 py-0.5 text-[0.68rem] text-white dark:text-slate-950"
                    aria-label={`${pendingInvites} pending invitations`}
                  >
                    {pendingInvites}
                  </span>
                ) : undefined,
              )}
              {navItem("/settings", "Settings", Settings)}
            </ul>
          </div>

          {/* Account */}
          <div className="border-t border-line p-3">
            <div className="flex items-center gap-3 px-2 py-1.5">
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent"
              >
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{displayName}</p>
                <p className="truncate text-xs text-muted" title={user.email}>
                  {user.email}
                </p>
              </div>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="btn-icon btn"
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogOut className="size-[18px]" aria-hidden />
                </button>
              </form>
            </div>
          </div>
        </div>
      </nav>

      {/* Scrim behind the mobile drawer */}
      {open && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close navigation menu"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
        />
      )}
    </>
  );
}
