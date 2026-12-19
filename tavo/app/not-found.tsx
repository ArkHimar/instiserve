import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-6 text-center">
      <p className="text-4xl font-bold tracking-tight">
        Tavo<span className="text-accent">.</span>
      </p>
      <h1 className="mt-6 text-lg font-semibold">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        That page doesn&apos;t exist — it may have been deleted, or the link is
        mistyped.
      </p>
      <div className="mt-6 flex gap-2.5">
        <Link href="/" className="btn btn-primary">
          Back to Overview
        </Link>
        <Link href="/lists" className="btn btn-outline">
          My Lists
        </Link>
      </div>
    </div>
  );
}
