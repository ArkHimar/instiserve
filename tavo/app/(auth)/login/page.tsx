import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { getSessionUser } from "@/lib/auth";
import { enabledOAuthProviders, oauthErrorMessage } from "@/lib/oauth";
import { safeNext } from "@/lib/paths";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/");

  const sp = await searchParams;
  const next = safeNext(sp.next) ?? undefined;
  const providers = enabledOAuthProviders();
  const banner = sp.reset === "done"
    ? "Password updated — sign in with your new password."
    : sp.deleted === "1"
      ? "Your account and all of its data have been deleted."
      : sp.joined === "1"
        ? "Welcome to Tavo! Create your first list to get started."
        : null;

  return (
    <div className="space-y-4">
      {banner && (
        <div
          role="status"
          className="rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-sm font-medium text-success"
        >
          {banner}
        </div>
      )}

      <AuthForm
        mode="login"
        next={next}
        providerError={oauthErrorMessage(sp.oauth)}
        socialSignIn={providers.length ? <OAuthButtons providers={providers} next={next} /> : undefined}
      />

      <p className="text-center text-xs text-muted">
        Protected workspace —{" "}
        <Link href="/signup" className="underline hover:text-ink">
          start fresh
        </Link>{" "}
        or{" "}
        <Link href="/forgot-password" className="underline hover:text-ink">
          recover a password
        </Link>
        .
      </p>
    </div>
  );
}
