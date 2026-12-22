// lovable-skill: lovable-auth-expo@2. A newer skill release replaces this file; extend behavior in app code.
import { requireAudience, requireClientId, type GetSessionOptions } from "@lovable.dev/lovable-auth-js/server";

import { getAuth } from "@/integrations/auth/auth.server";

const cloudAudiences = import.meta.glob<{ LOVABLE_CLOUD_AUDIENCE: string }>(
  "/src/integrations/supabase/cloud-audience.ts",
  { eager: true },
);

export async function authenticateApiRequest(request: Request, allowAnonymous = false) {
  const cloudAudience = cloudAudiences["/src/integrations/supabase/cloud-audience.ts"]?.LOVABLE_CLOUD_AUDIENCE;
  if (!cloudAudience) throw new Error("Missing generated Lovable Cloud audience");
  const authorization = request.headers.get("Authorization");
  let options: GetSessionOptions = { request };
  if (authorization !== null) {
    const token = /^Bearer\s+(\S+)$/i.exec(authorization)?.[1];
    if (!token) return null;
    const audience = process.env["LOVABLE_AUTH_BACKEND_AUDIENCE"];
    const clientId = process.env["LOVABLE_AUTH_NATIVE_CLIENT_ID"];
    if (!audience || !clientId) {
      throw new Error(
        "Missing LOVABLE_AUTH_BACKEND_AUDIENCE or LOVABLE_AUTH_NATIVE_CLIENT_ID. Register the native client in Lovable Auth.",
      );
    }
    options = {
      accessToken: token,
      accessTokenValidators: [requireAudience(audience), requireClientId(clientId)],
    };
  }

  const auth = getAuth();
  const session = await auth.getSession(options);
  if (!session?.user.id) {
    if (!allowAnonymous || authorization !== null) return null;
    return { userId: null, getDataAccessToken: async () => null };
  }
  if (authorization === null && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const fetchSite = request.headers.get("Sec-Fetch-Site");
    const sameOrigin =
      fetchSite !== null ? fetchSite === "same-origin" : request.headers.get("Origin") === new URL(request.url).origin;
    if (!sameOrigin) return null;
  }

  return {
    userId: session.user.id,
    async getDataAccessToken(): Promise<string> {
      const exchanged = await auth.requestAccessToken({ ...options, audience: cloudAudience });
      if (!exchanged) throw new Error("Could not obtain a Lovable Cloud access token");
      return exchanged.accessToken;
    },
  };
}
