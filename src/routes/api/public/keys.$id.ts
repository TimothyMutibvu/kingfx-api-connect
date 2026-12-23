import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPatch } from "@/lib/api-route";

const Done = z.object({ ok: z.boolean() });

async function requireOwner(supabase: Parameters<typeof import("@/lib/brokers/index.server").isOwner>[0], userId: string) {
  const { isOwner } = await import("@/lib/brokers/index.server");
  if (!(await isOwner(supabase, userId))) throw apiError(403, "Only the owner can manage product keys.");
}

export const Route = createFileRoute("/api/public/keys/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "setKeyActive",
        summary: "Owner only: switches a product key on or off. A switched-off key stops working for its member.",
        input: z.object({ id: z.uuid(), active: z.boolean() }),
        output: Done,
        handler: async ({ input, supabase, userId }) => {
          await requireOwner(supabase, userId);
          const { data, error } = await supabase
            .from("product_keys")
            .update({ is_active: input.active })
            .eq("id", input.id)
            .select("id");
          if (error) throw error;
          if (data.length === 0) throw apiError(404, "Key not found");
          return { ok: true };
        },
      }),
      apiDelete({
        name: "deleteKey",
        summary: "Owner only: deletes a product key. A member who used it loses access.",
        input: z.object({ id: z.uuid() }),
        output: Done,
        handler: async ({ input, supabase, userId }) => {
          await requireOwner(supabase, userId);
          const { error } = await supabase.from("product_keys").delete().eq("id", input.id);
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
