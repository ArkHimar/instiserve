import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { AppearanceSection } from "@/components/settings/AppearanceSection";
import { SecuritySection } from "@/components/settings/SecuritySection";
import { NotificationsSection } from "@/components/settings/NotificationsSection";
import { DataSection } from "@/components/settings/DataSection";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { db } from "@/lib/db";
import { enabledOAuthProviders, isOAuthProvider, OAUTH_LABELS, oauthErrorMessage } from "@/lib/oauth";
import { isDemoEmail } from "@/services/oauth";

export const metadata: Metadata = { title: "Settings" };

/** Curated, stable timezone list (no runtime enumeration → no hydration drift). */
const TIMEZONES = [
  "UTC",
  "Africa/Lagos",
  "Africa/Accra",
  "Africa/Abidjan",
  "Africa/Dakar",
  "Africa/Cairo",
  "Africa/Nairobi",
  "Africa/Johannesburg",
  "Africa/Casablanca",
  "Africa/Khartoum",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Lisbon",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Europe/Rome",
  "Europe/Warsaw",
  "Europe/Athens",
  "Europe/Moscow",
  "America/New_York",
  "America/Toronto",
  "America/Chicago",
  "America/Mexico_City",
  "America/Denver",
  "America/Los_Angeles",
  "America/Vancouver",
  "America/Sao_Paulo",
  "America/Argentina/Buenos_Aires",
  "Asia/Jerusalem",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Hong_Kong",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Perth",
  "Australia/Sydney",
  "Pacific/Auckland",
];

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const user = await requireUser();
  const { oauth } = await searchParams;
  const providers = isDemoEmail(user.email) ? [] : enabledOAuthProviders();
  const accounts = providers.length ? await db.oAuthAccount.findMany({
    where: { userId: user.id },
    select: { provider: true },
  }) : [];
  const connected = accounts.map(({ provider }) => provider).filter(isOAuthProvider);
  const available = providers.filter((provider) => !connected.includes(provider));
  const providerError = oauthErrorMessage(oauth);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Profile, appearance, security, notifications and your data.
        </p>
      </header>

      <section aria-labelledby="profile-heading" className="card p-6">
        <h2 id="profile-heading" className="text-base font-semibold tracking-tight">
          Profile
        </h2>
        <p className="mt-0.5 text-sm text-muted">
          Your display name and the timezone that drives Today, Upcoming and
          overdue calculations.
        </p>
        <div className="mt-5">
          <ProfileForm
            name={user.name ?? ""}
            email={user.email}
            timezone={user.timezone}
            timezones={TIMEZONES}
          />
        </div>
      </section>

      <section aria-labelledby="appearance-heading" className="card p-6">
        <h2 id="appearance-heading" className="text-base font-semibold tracking-tight">
          Appearance
        </h2>
        <p className="mt-0.5 text-sm text-muted">
          Stored on this device — applied before first paint, so no flash.
        </p>
        <div className="mt-4">
          <AppearanceSection />
        </div>
      </section>

      <section aria-labelledby="security-heading" className="card p-6">
        <h2 id="security-heading" className="text-base font-semibold tracking-tight">
          Security
        </h2>
        {user.hasPassword ? (
          <>
            <p className="mt-0.5 text-sm text-muted">
              Changing your password signs out every other browser or device.
            </p>
            <div className="mt-4"><SecuritySection /></div>
          </>
        ) : (
          <p className="mt-0.5 text-sm text-muted">This account uses a connected provider to sign in.</p>
        )}
        {providers.length > 0 && (
          <div className="mt-5 space-y-3 border-t border-line pt-4">
            <h3 className="text-sm font-semibold">Connected sign-in providers</h3>
            {providerError && <p role="alert" className="text-sm text-danger">{providerError}</p>}
            {oauth === "connected" && <p role="status" className="text-sm text-success">Provider connected.</p>}
            {connected.length > 0 && (
              <p className="text-sm text-muted">{connected.map((provider) => OAUTH_LABELS[provider]).join(", ")}</p>
            )}
            {available.length > 0 && (
              <p className="text-sm text-muted">Connect a provider that uses your verified Tavo email.</p>
            )}
            <OAuthButtons providers={available} link />
          </div>
        )}
      </section>

      <section aria-labelledby="notifications-heading" className="card p-6">
        <h2 id="notifications-heading" className="text-base font-semibold tracking-tight">
          Notifications
        </h2>
        <div className="mt-4">
          <NotificationsSection weeklyDigest={user.weeklyDigest} />
        </div>
      </section>

      <section
        aria-labelledby="data-heading"
        className="card border-danger/25 p-6"
      >
        <h2 id="data-heading" className="text-base font-semibold tracking-tight">
          Data &amp; privacy
        </h2>
        <p className="mt-0.5 text-sm text-muted">
          Export everything you have stored, or permanently delete your account.
        </p>
        <div className="mt-4">
          <DataSection email={user.email} />
        </div>
      </section>
    </div>
  );
}
