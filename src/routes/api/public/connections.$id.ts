import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPost } from "@/lib/api-route";

const Done = z.object({ ok: z.boolean() });

export const Route = createFileRoute("/api/public/connections/$id")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "selectConnection",
        summary: "Makes one of the caller's connections the account in use",
        input: z.object({ id: z.uuid() }),
        output: Done,
        handler: async ({ input, supabase, userId }) => {
          const { data: target, error: findError } = await supabase
            .from("broker_connections")
            .select("id")
            .eq("id", input.id)
            .eq("user_id", userId)
            .maybeSingle();
          if (findError) throw findError;
          if (!target) throw apiError(404, "Connection not found");
          const off = await supabase.from("broker_connections").update({ is_active: false }).eq("user_id", userId);
          if (off.error) throw off.error;
          const on = await supabase
            .from("broker_connections")
            .update({ is_active: true })
            .eq("id", input.id)
            .eq("user_id", userId);
          if (on.error) throw on.error;
          return { ok: true };
        },
      }),
      apiDelete({
        name: "disconnectBroker",
        summary: "Removes one of the caller's connections and its stored token",
        input: z.object({ id: z.uuid() }),
        output: Done,
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.from("broker_connections").delete().eq("id", input.id).eq("user_id", userId);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
