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
        input: z.object({ code: z.string().trim().min(6).max(40) }),
        output: LicenseSchema,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.rpc("redeem_product_key", { _code: input.code });
          if (error) {
            if (error.message.includes("invalid_key")) throw apiError(400, "This product key is not valid.");
            if (error.message.includes("key_used")) throw apiError(400, "This product key was already used.");
            throw error;
          }
          const row = data[0];
          if (!row) throw apiError(400, "This product key is not valid.");
          return {
            active: true,
            lifetime: row.lifetime,
            expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
          };
        },
      }),
    ),
  },
});
