// One entry point for the routes: loads the caller's connection and talks to its broker.
import type { SupabaseClient } from "@supabase/supabase-js";

import { apiError } from "@/lib/api-route";
import { type License, licenseFrom } from "@/lib/license";
import type { Database } from "@/integrations/supabase/types";

import { decryptToken } from "./crypto.server";
import { derivClosePosition, derivPlaceOrder, derivSnapshot } from "./deriv.server";
import { metaClosePosition, metaPlaceOrder, metaSnapshot } from "./metaapi.server";
import { BrokerError, type BrokerSnapshot, type OrderRequest, type OrderResult, type StoredConnection } from "./types";

type Client = SupabaseClient<Database>;

/** The answer status for a broker that could not be reached or refused the sign-in; the phone may simulate then. */
export const BROKER_SESSION_STATUS = 424;

/** Turns a broker failure into an answer the app shows, with the broker's code in front; anything else stays a server error. */
export async function brokerCall<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof BrokerError) {
      console.error("[broker]", error.code ?? "BrokerError", error.message);
      const text = error.code ? `[${error.code}] ${error.message}` : error.message;
      throw apiError(error.session ? BROKER_SESSION_STATUS : 400, text);
    }
    throw error;
  }
}

export async function isOwner(supabase: Client, userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw error;
  return data === true;
}

export type { License };

/** The caller's product key status. The owner needs none; a blocked member has none. */
export async function readLicense(supabase: Client, userId: string, owner: boolean, deviceId?: string): Promise<License> {
  if (owner) return licenseFrom({ keys: [], owner: true, blocked: false, now: Date.now() });
  const [keys, block] = await Promise.all([
    supabase.from("product_keys").select("expires_at, is_active, device_id").eq("redeemed_by", userId).limit(50),
    supabase.from("blocked_users").select("user_id").eq("user_id", userId).maybeSingle(),
  ]);
  if (keys.error) throw keys.error;
  if (block.error) throw block.error;
  return licenseFrom({
    keys: keys.data.map((row) => ({
      expiresAt: row.expires_at === null ? null : new Date(row.expires_at).toISOString(),
      isActive: row.is_active,
      deviceId: row.device_id,
    })),
    owner: false,
    blocked: block.data !== null,
    deviceId,
    now: Date.now(),
  });
}

export async function requireLicense(supabase: Client, userId: string): Promise<void> {
  const license = await readLicense(supabase, userId, await isOwner(supabase, userId));
  if (license.reason === "blocked") throw apiError(403, "Your account is blocked. Contact Admin.");
  if (!license.active) throw apiError(403, "Activate a KingFX product key first.");
}

export async function activeConnection(supabase: Client, userId: string): Promise<StoredConnection | null> {
  const { data, error } = await supabase
    .from("broker_connections")
    .select("provider, account_id, app_id, region, is_demo, token_cipher")
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) throw error;
  const row = data[0];
  if (!row) return null;
  return {
    provider: row.provider,
    accountId: row.account_id,
    appId: row.app_id,
    region: row.region,
    isDemo: row.is_demo,
    token: await decryptToken(row.token_cipher),
  };
}

const derivAuth = (c: StoredConnection) => ({ token: c.token, appId: c.appId ?? "", isDemo: c.isDemo });
const metaAuth = (c: StoredConnection) => ({ token: c.token, accountId: c.accountId, region: c.region ?? "new-york" });

export function snapshot(c: StoredConnection): Promise<BrokerSnapshot> {
  return brokerCall(() => (c.provider === "deriv" ? derivSnapshot(derivAuth(c), c.accountId) : metaSnapshot(metaAuth(c))));
}

export function placeOrder(c: StoredConnection, order: OrderRequest): Promise<OrderResult> {
  return brokerCall(() =>
    c.provider === "deriv" ? derivPlaceOrder(derivAuth(c), c.accountId, order) : metaPlaceOrder(metaAuth(c), order),
  );
}

export function closePosition(c: StoredConnection, positionId: string): Promise<void> {
  return brokerCall(() =>
    c.provider === "deriv"
      ? derivClosePosition(derivAuth(c), c.accountId, positionId)
      : metaClosePosition(metaAuth(c), positionId),
  );
}

/** How many Auto Trade orders the caller placed on this account since midnight UTC. */
export async function autoTradesToday(supabase: Client, userId: string, c: StoredConnection): Promise<number> {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const { count, error } = await supabase
    .from("trades")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("provider", c.provider)
    .eq("account_id", c.accountId)
    .eq("source", "auto")
    .gte("created_at", start);
  if (error) throw error;
  return count ?? 0;
}
