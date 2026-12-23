import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { LicenseSchema } from "@/lib/api-schemas/kingfx";

export const Route = createFileRoute("/api/public/license")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "redeemKey",
        summary: "Activates a product key for the caller",
        input: z.object({ code: z.string().trim().min(6).max(40), deviceId: z.string().trim().min(8).max(100).optional() }),
        output: LicenseSchema,
        handler: async ({ input, supabase }) => {
          // A wrong, used or switched-off key gets the same answer, so nobody can probe for valid keys.
          const invalid = apiError(400, "Invalid Product Key. Contact Admin.");
          const { data, error } = await supabase.rpc("redeem_product_key_on_device", {
            _code: input.code,
            _device_id: input.deviceId ?? "",
          });
          if (error) {
            if (error.message.includes("user_blocked")) throw apiError(403, "Your account is blocked. Contact Admin.");
            if (/invalid_key|key_used|key_inactive/.test(error.message)) throw invalid;
            throw error;
          }
          const row = data[0];
          if (!row) throw invalid;
          return {
            active: true,
            lifetime: row.lifetime,
            expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
            reason: null,
          };
        },
      }),
    ),
  },
});
