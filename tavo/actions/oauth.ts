"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { beginOAuth, getOAuthConfig, isOAuthProvider, OAUTH_FLOW_SECONDS } from "@/lib/oauth";
import { safeNext } from "@/lib/paths";
import { isDemoEmail } from "@/services/oauth";

export async function startOAuth(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  const linking = formData.get("link") === "1";
  if (linking && !user) redirect("/login");
  if (user && !linking) redirect("/");
  if (user && isDemoEmail(user.email)) redirect("/settings");

  const destination = linking ? "/settings" : "/login";
  const provider = formData.get("provider");
  if (!isOAuthProvider(provider)) redirect(`${destination}?oauth=unavailable`);
  const config = getOAuthConfig(provider);
  if (!config) redirect(`${destination}?oauth=unavailable`);

  const target = safeNext(formData.get("next"));
  const next = target && target.length <= 1000 ? target : undefined;
  const { url, flow } = await beginOAuth(provider, config, next, user?.sessionId);
  const jar = await cookies();
  jar.set(config.cookie.name, JSON.stringify(flow), {
    ...config.cookie.options,
    maxAge: OAUTH_FLOW_SECONDS,
  });
  redirect(url.toString());
}
