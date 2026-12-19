import Link from "next/link";
import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth/ForgotForm";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div className="card p-7 sm:p-8">
      <h1 className="text-xl font-bold tracking-tight">Reset your password</h1>
      <p className="mt-1 text-sm text-muted">
        Enter your account email and we&apos;ll send a single-use link that
        expires in one hour.
      </p>

      <div className="mt-6">
        <ForgotForm />
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-accent hover:underline">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
