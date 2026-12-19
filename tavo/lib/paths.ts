/** Subpath the app is mounted under: "" locally, "/tavo" in production. */
export function basePath(): string {
  const raw = process.env.BASE_PATH ?? "";
  const cleaned = raw === "/" ? "" : raw.replace(/\/$/, "");
  return cleaned;
}

/**
 * Prefix an absolute in-app path with the base path.
 * Use for browser URLs and cookie paths. Next.js `redirect()` and `next/link`
 * apply the configured base path automatically and must receive unprefixed paths.
 */
export function appPath(path: string): string {
  const base = basePath();
  if (!base) return path;
  if (!path.startsWith("/")) return `${base}/${path}`;
  return `${base}${path}`;
}

/** Cookie path so the session cookie is scoped to the app subpath. */
export const COOKIE_PATH = basePath() || "/";

/**
 * Sanitises a `?next=` redirect target so it can only be an in-app path
 * (prevents open redirects).
 */
export function safeNext(next: unknown): string | null {
  if (typeof next !== "string") return null;
  if (!next.startsWith("/")) return null; // must be an in-app path
  if (next.startsWith("//")) return null; // protocol-relative URL
  if (next.includes("\\") || next.includes("\0")) return null;
  if (next.includes("#")) return null;
  return next;
}
