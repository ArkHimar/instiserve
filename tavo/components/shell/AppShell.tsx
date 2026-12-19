"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { Sidebar } from "@/components/shell/Sidebar";
import { ThemeToggle } from "@/components/shell/ThemeToggle";

type Props = {
  user: { name: string | null; email: string };
  quickLists: { id: string; name: string; color: string }[];
  todayCount: number;
  pendingInvites: number;
  listCount: number;
  children: ReactNode;
};

/**
 * Client shell: sidebar + mobile drawer + top bar.
 * Page content is passed through as a server-rendered slot.
 */
export function AppShell({
  user,
  quickLists,
  todayCount,
  pendingInvites,
  listCount,
  children,
}: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-paper">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <Sidebar
        user={user}
        quickLists={quickLists}
        todayCount={todayCount}
        pendingInvites={pendingInvites}
        listCount={listCount}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />

      <div className="lg:pl-64">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-surface/90 px-3 py-2.5 backdrop-blur lg:hidden">
          <button
            type="button"
            className="btn-icon btn"
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <Menu className="size-5" aria-hidden />
          </button>
          <Link
            href="/"
            className="flex-1 text-lg font-bold tracking-tight"
            aria-label="Tavo home"
          >
            Tavo<span className="text-accent">.</span>
          </Link>
          <ThemeToggle />
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-6 lg:px-10 lg:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
