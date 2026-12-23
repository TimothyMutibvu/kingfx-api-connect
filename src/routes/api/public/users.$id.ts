import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/users/$id")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "setUserBlocked",
        summary: "Owner only: blocks a member from KingFX, or lets them back in",
        input: z.object({ id: z.uuid(), blocked: z.boolean() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const { isOwner } = await import("@/lib/brokers/index.server");
          if (!(await isOwner(supabase, userId))) throw apiError(403, "Only the owner can block members.");
          if (input.id === userId) throw apiError(400, "You cannot block yourself.");
          const result = input.blocked
            ? await supabase.from("blocked_users").upsert({ user_id: input.id }, { onConflict: "user_id", ignoreDuplicates: true })
            : await supabase.from("blocked_users").delete().eq("user_id", input.id);
          if (result.error) throw result.error;
          return { ok: true };
        },
      }),
    ),
  },
});
