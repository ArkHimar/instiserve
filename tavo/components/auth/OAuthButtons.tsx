import { startOAuth } from "@/actions/oauth";
import { OAUTH_LABELS, type OAuthProvider } from "@/lib/oauth";

export function OAuthButtons({
  providers,
  next,
  link = false,
}: {
  providers: OAuthProvider[];
  next?: string;
  link?: boolean;
}) {
  if (!providers.length) return null;

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {providers.map((provider) => (
        <form key={provider} action={startOAuth}>
          <input type="hidden" name="provider" value={provider} />
          {next && <input type="hidden" name="next" value={next} />}
          {link && <input type="hidden" name="link" value="1" />}
          <button type="submit" className="btn btn-outline w-full">
            {link ? "Connect" : "Continue with"} {OAUTH_LABELS[provider]}
          </button>
        </form>
      ))}
    </div>
  );
}
