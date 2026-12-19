import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetForm } from "@/components/auth/ResetForm";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/");

  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";

  if (!token) {
    return (
      <div className="card p-7 text-center sm:p-8">
        <h1 className="text-xl font-bold tracking-tight">Invalid reset link</h1>
        <p className="mt-2 text-sm text-muted">
          This link is missing its token. Request a new one and try again.
        </p>
        <Link href="/forgot-password" className="btn btn-primary mt-5 inline-flex">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <div className="card p-7 sm:p-8">
      <h1 className="text-xl font-bold tracking-tight">Choose a new password</h1>
      <p className="mt-1 text-sm text-muted">
        Your other sessions will be signed out once the password changes.
      </p>
      <div className="mt-6">
        <ResetForm token={token} />
      </div>
    </div>
  );
}
