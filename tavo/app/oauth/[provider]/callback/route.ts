import { cookies } from "next/headers";
import { getSessionUser, requestMeta, setSessionCookie } from "@/lib/auth";
import { finishOAuth, getOAuthConfig, isOAuthProvider, oauthReturnUrl, readOAuthFlow } from "@/lib/oauth";
import { resolveOAuthAccount, isDemoEmail } from "@/services/oauth";
import { startSession } from "@/services/auth";

export async function GET(request: Request, context: RouteContext<"/oauth/[provider]/callback">) {
  const { provider } = await context.params;
  if (!isOAuthProvider(provider)) return new Response(null, { status: 404 });
  const config = getOAuthConfig(provider);
  if (!config) return new Response(null, { status: 404 });

  const jar = await cookies();
  const flow = readOAuthFlow(jar.get(config.cookie.name)?.value);
  const params = new URL(request.url).searchParams;

  const redirectTo = (path: string) => new Response(null, {
    status: 303,
    headers: {
      Location: oauthReturnUrl(config.origin, path).href,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
  const errorPath = flow?.linkSession ? "/settings" : "/login";
  const fail = (code: string) => redirectTo(`${errorPath}?oauth=${code}`);
  if (!flow || params.getAll("state").length !== 1 || params.get("state") !== flow.state) {
    return fail("failed");
  }
  jar.set(config.cookie.name, "", { ...config.cookie.options, maxAge: 0 });
  if (params.get("error") === "access_denied") return fail("cancelled");

  try {
    const user = await getSessionUser();
    if (flow.linkSession) {
      if (!user || user.sessionId !== flow.linkSession || isDemoEmail(user.email)) {
        return fail("failed");
      }
    } else if (user) {
      return redirectTo("/");
    }

    const identity = await finishOAuth(provider, config, params, flow);
    const result = await resolveOAuthAccount(provider, identity, user ?? undefined);
    if ("error" in result) return fail(result.error);
    if (user) return redirectTo("/settings?oauth=connected");

    const token = await startSession(result.userId, await requestMeta());
    await setSessionCookie(token);
    return redirectTo(flow.next ?? "/");
  } catch {
    return fail("failed");
  }
}
