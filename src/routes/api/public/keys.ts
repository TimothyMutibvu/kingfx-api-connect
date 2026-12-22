import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { ProductKey } from "@/lib/api-schemas/kingfx";

const toKey = (row: {
  id: string;
  code: string;
  duration_days: number | null;
  redeemed_by: string | null;
  expires_at: string | null;
  created_at: string;
}) => ({
  id: row.id,
  code: row.code,
  durationDays: row.duration_days,
  used: row.redeemed_by !== null,
  expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
  createdAt: new Date(row.created_at).toISOString(),
});

const COLUMNS = "id, code, duration_days, redeemed_by, expires_at, created_at";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join("");
  return `KINGFX-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

async function requireOwner(supabase: Parameters<typeof import("@/lib/brokers/index.server").isOwner>[0], userId: string) {
  const { isOwner } = await import("@/lib/brokers/index.server");
  if (!(await isOwner(supabase, userId))) throw apiError(403, "Only the owner can manage product keys.");
}

export const Route = createFileRoute("/api/public/keys")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listKeys",
        summary: "Owner only: the newest product keys",
        output: z.object({ keys: z.array(ProductKey) }),
        handler: async ({ supabase, userId }) => {
          await requireOwner(supabase, userId);
          const { data, error } = await supabase
            .from("product_keys")
            .select(COLUMNS)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .limit(100);
          if (error) throw error;
          return { keys: data.map(toKey) };
        },
      }),
      apiPost({
        name: "createKey",
        summary: "Owner only: creates a product key. durationDays null means lifetime.",
        input: z.object({ durationDays: z.number().int().min(1).max(3650).nullable() }),
        output: ProductKey,
        handler: async ({ input, supabase, userId }) => {
          await requireOwner(supabase, userId);
          const { data, error } = await supabase
            .from("product_keys")
            .insert({ code: newCode(), duration_days: input.durationDays, created_by: userId })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          return toKey(data);
        },
      }),
    ),
  },
});
