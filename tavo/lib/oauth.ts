import * as oauth from "oauth4webapi";
import { z } from "zod";
import { appPath, basePath, safeNext } from "@/lib/paths";

export const OAUTH_PROVIDERS = ["google", "github"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

export const OAUTH_LABELS: Record<OAuthProvider, string> = {
  google: "Google",
  github: "GitHub",
};

const servers: Record<OAuthProvider, oauth.AuthorizationServer> = {
  google: {
    issuer: "https://accounts.google.com",
    authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth",
    token_endpoint: "https://oauth2.googleapis.com/token",
    jwks_uri: "https://www.googleapis.com/oauth2/v3/certs",
    id_token_signing_alg_values_supported: ["RS256"],
  },
  github: {
    issuer: "https://github.com",
    authorization_endpoint: "https://github.com/login/oauth/authorize",
    token_endpoint: "https://github.com/login/oauth/access_token",
  },
};

export function isOAuthProvider(value: unknown): value is OAuthProvider {
  return value === "google" || value === "github";
}

export function getOAuthConfig(provider: OAuthProvider) {
  const clientId = (provider === "google" ? process.env.GOOGLE_CLIENT_ID : process.env.GITHUB_CLIENT_ID)?.trim();
  const secret = (provider === "google" ? process.env.GOOGLE_CLIENT_SECRET : process.env.GITHUB_CLIENT_SECRET)?.trim();
  const url = z.url().safeParse(process.env.APP_URL);
  if (!clientId || !secret || !url.success) return null;

  const origin = new URL(url.data);
  const secure = origin.protocol === "https:";
  if (!secure && (origin.protocol !== "http:" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname) ||
    (process.env.NODE_ENV === "production" && process.env.ALLOW_INSECURE !== "1"))) {
    return null;
  }
  return {
    server: servers[provider],
    client: { client_id: clientId },
    clientAuth: oauth.ClientSecretPost(secret),
    origin: origin.origin,
    redirectUri: origin.origin + appPath(`/oauth/${provider}/callback`),
    cookie: {
      name: `${secure ? "__Host-" : ""}tavo_oauth_${provider}`,
      options: { path: "/", httpOnly: true, sameSite: "lax", secure } as const,
    },
  };
}

export function enabledOAuthProviders(): OAuthProvider[] {
  return OAUTH_PROVIDERS.filter((provider) => getOAuthConfig(provider) !== null);
}

export function oauthReturnUrl(origin: string, next: unknown): URL {
  const url = new URL(origin + appPath(safeNext(next) ?? "/"));
  const base = basePath();
  if (url.origin !== origin || (base && url.pathname !== base && !url.pathname.startsWith(base + "/"))) {
    return new URL(origin + appPath("/"));
  }
  return url;
}

const randomValue = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const flowSchema = z.object({
  state: randomValue,
  verifier: randomValue,
  nonce: randomValue,
  next: z.string().max(1000).optional(),
  linkSession: z.string().optional(),
  expiresAt: z.number(),
});
type OAuthFlow = z.infer<typeof flowSchema>;

export const OAUTH_FLOW_SECONDS = 600;

export function readOAuthFlow(cookie: string | undefined): OAuthFlow | null {
  if (!cookie) return null;
  try {
    const flow = flowSchema.safeParse(JSON.parse(cookie));
    return flow.success && flow.data.expiresAt > Date.now() ? flow.data : null;
  } catch {
    return null;
  }
}

type OAuthConfig = NonNullable<ReturnType<typeof getOAuthConfig>>;

export async function beginOAuth(
  provider: OAuthProvider,
  config: OAuthConfig,
  next?: string,
  linkSession?: string,
) {
  const flow: OAuthFlow = {
    state: oauth.generateRandomState(),
    verifier: oauth.generateRandomCodeVerifier(),
    nonce: oauth.generateRandomNonce(),
    next,
    linkSession,
    expiresAt: Date.now() + OAUTH_FLOW_SECONDS * 1000,
  };
  const url = new URL(config.server.authorization_endpoint!);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: config.client.client_id,
    redirect_uri: config.redirectUri,
    scope: provider === "google" ? "openid email profile" : "user:email",
    state: flow.state,
    code_challenge: await oauth.calculatePKCECodeChallenge(flow.verifier),
    code_challenge_method: "S256",
  }).toString();
  if (provider === "google") url.searchParams.set("nonce", flow.nonce);
  return { url, flow };
}

export type OAuthIdentity = { subject: string; email?: string; name?: string };

const githubUser = z.object({
  id: z.number().int().positive(),
  login: z.string(),
  name: z.string().nullable(),
});
const githubEmails = z.array(z.object({
  email: z.email().max(254),
  primary: z.boolean(),
  verified: z.boolean(),
}));
const verifiedEmail = z.email().max(254);

async function githubProfile(path: "/user" | "/user/emails", token: string) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}` },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error("GitHub profile request failed");
  return response.json() as Promise<unknown>;
}

export async function finishOAuth(
  provider: OAuthProvider,
  config: OAuthConfig,
  params: URLSearchParams,
  flow: OAuthFlow,
): Promise<OAuthIdentity> {
  const { server, client } = config;
  const callback = oauth.validateAuthResponse(server, client, params, flow.state);
  const response = await oauth.authorizationCodeGrantRequest(
    server, client, config.clientAuth, callback, config.redirectUri, flow.verifier,
    { signal: AbortSignal.timeout(8_000) },
  );

  if (provider === "google") {
    const token = await oauth.processAuthorizationCodeResponse(server, client, response, {
      expectedNonce: flow.nonce,
      requireIdToken: true,
    });
    await oauth.validateApplicationLevelSignature(server, response, {
      signal: AbortSignal.timeout(8_000),
    });
    const claims = oauth.getValidatedIdTokenClaims(token)!;
    return {
      subject: claims.sub,
      email: claims.email_verified === true ? verifiedEmail.safeParse(claims.email).data : undefined,
      name: typeof claims.name === "string" ? claims.name : undefined,
    };
  }

  const token = await oauth.processAuthorizationCodeResponse(server, client, response);
  const [profile, emails] = await Promise.all([
    githubProfile("/user", token.access_token),
    githubProfile("/user/emails", token.access_token),
  ]);
  const user = githubUser.parse(profile);
  const email = githubEmails.parse(emails).find((item) => item.primary && item.verified)?.email;
  return { subject: String(user.id), name: user.name ?? user.login, email };
}

export function oauthErrorMessage(error: unknown): string | null {
  switch (error) {
    case "existing-account":
      return "This email already has a Tavo account. Sign in as usual, then connect this provider in Settings.";
    case "different-account":
      return "Choose an unconnected provider account with the same verified email as your Tavo account.";
    case "email-required":
      return "Your provider must share a verified email address with Tavo.";
    case "cancelled":
      return "Sign-in was cancelled. You can try again.";
    case "unavailable":
      return "This sign-in provider is currently unavailable.";
    case "failed":
      return "We couldn’t finish signing in. Please try again.";
    default:
      return null;
  }
}
