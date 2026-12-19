import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { getSessionUser } from "@/lib/auth";
import { enabledOAuthProviders } from "@/lib/oauth";
import { safeNext } from "@/lib/paths";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/");

  const sp = await searchParams;
  const next = safeNext(sp.next) ?? undefined;

  const providers = enabledOAuthProviders();
  return (
    <AuthForm
      mode="signup"
      next={next}
      socialSignIn={providers.length ? <OAuthButtons providers={providers} next={next} /> : undefined}
    />
  );
}
