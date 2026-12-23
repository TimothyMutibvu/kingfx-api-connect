import { createFileRoute } from "@tanstack/react-router";

import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Me } from "@/lib/api-schemas/kingfx";

export const Route = createFileRoute("/api/public/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMe",
        summary: "The caller's product key status, owner flag and broker connections",
        input: z.object({ deviceId: z.string().trim().min(8).max(100).optional() }),
        output: Me,
        handler: async ({ input, supabase, userId }) => {
          const { isOwner, readLicense } = await import("@/lib/brokers/index.server");
          const owner = await isOwner(supabase, userId);
          const license = await readLicense(supabase, userId, owner, input.deviceId);
          const profile = await supabase.from("profiles").select("full_name, email, phone").eq("user_id", userId).maybeSingle();
          if (profile.error) throw profile.error;
          const { data, error } = await supabase
            .from("broker_connections")
            .select("id, provider, account_id, label, currency, is_demo, is_active")
            .eq("user_id", userId)
            .order("created_at", { ascending: true });
          if (error) throw error;
          return {
            isOwner: owner,
            license,
            profile: profile.data
              ? { fullName: profile.data.full_name, email: profile.data.email, phone: profile.data.phone }
              : null,
            connections: data.map((row) => ({
              id: row.id,
              provider: row.provider,
              accountId: row.account_id,
              label: row.label,
              currency: row.currency,
              isDemo: row.is_demo,
              isActive: row.is_active,
            })),
          };
        },
      }),
    ),
  },
});
