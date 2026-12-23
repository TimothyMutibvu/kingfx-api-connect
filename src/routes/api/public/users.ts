import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { Member } from "@/lib/api-schemas/kingfx";
import { licenseFrom } from "@/lib/license";

const STATUS = { none: "No key", expired: "Expired", deactivated: "Deactivated", device: "Active", blocked: "Blocked" } as const;

export const Route = createFileRoute("/api/public/users")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listUsers",
        summary: "Owner only: every member with the key they used, its expiry and their status",
        output: z.object({ users: z.array(Member) }),
        handler: async ({ supabase, userId }) => {
          const { isOwner } = await import("@/lib/brokers/index.server");
          if (!(await isOwner(supabase, userId))) throw apiError(403, "Only the owner can see members.");
          const profiles = await supabase
            .from("profiles")
            .select("user_id, full_name, email, phone")
            .neq("user_id", userId)
            .order("created_at", { ascending: false })
            .order("user_id", { ascending: true })
            .limit(200);
          if (profiles.error) throw profiles.error;
          const ids = profiles.data.map((profile) => profile.user_id);
          if (ids.length === 0) return { users: [] };
          const [keys, blocks] = await Promise.all([
            supabase.from("product_keys").select("code, redeemed_by, expires_at, is_active, device_id").in("redeemed_by", ids),
            supabase.from("blocked_users").select("user_id").in("user_id", ids),
          ]);
          if (keys.error) throw keys.error;
          if (blocks.error) throw blocks.error;
          const blocked = new Set(blocks.data.map((row) => row.user_id));
          const now = Date.now();
          return {
            users: profiles.data.map((profile) => {
              const own = keys.data.filter((key) => key.redeemed_by === profile.user_id);
              const license = licenseFrom({
                keys: own.map((key) => ({
                  expiresAt: key.expires_at === null ? null : new Date(key.expires_at).toISOString(),
                  isActive: key.is_active,
                  deviceId: key.device_id,
                })),
                owner: false,
                blocked: blocked.has(profile.user_id),
                now,
              });
              // The key shown is the one that lasts longest; a lifetime key has no expiry.
              const shown = [...own].sort((a, b) => (a.expires_at === null ? -1 : b.expires_at === null ? 1 : b.expires_at.localeCompare(a.expires_at)))[0];
              return {
                id: profile.user_id,
                fullName: profile.full_name,
                email: profile.email,
                phone: profile.phone,
                keyCode: shown?.code ?? null,
                expiresAt: license.expiresAt,
                lifetime: license.lifetime,
                status: license.reason ? STATUS[license.reason] : "Active",
                blocked: blocked.has(profile.user_id),
              };
            }),
          };
        },
      }),
    ),
  },
});
