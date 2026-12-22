import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/positions/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "closePosition",
        summary: "Closes an open position on the account in use at the market price",
        input: z.object({ id: z.string().min(1).max(40) }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const broker = await import("@/lib/brokers/index.server");
          const connection = await broker.activeConnection(supabase, userId);
          if (!connection) throw apiError(400, "Connect a broker account first.");
          await broker.closePosition(connection, input.id);
          return { ok: true };
        },
      }),
    ),
  },
});
