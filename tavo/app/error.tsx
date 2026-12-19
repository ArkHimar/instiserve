"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

/** Global error boundary — shown for unexpected render/server failures. */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[tavo] page error:", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-6 text-center">
      <p className="text-4xl font-bold tracking-tight">
        Tavo<span className="text-accent">.</span>
      </p>
      <h1 className="mt-6 text-lg font-semibold">Something went wrong</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        An unexpected error occurred. Your data is safe — try again, and if it
        keeps happening, reload the page.
      </p>
      <button type="button" onClick={reset} className="btn btn-primary mt-6">
        <RotateCcw className="size-4" aria-hidden />
        Try again
      </button>
    </div>
  );
}
