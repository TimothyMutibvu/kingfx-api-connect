import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";
import { Profile } from "@/lib/api-schemas/kingfx";

export const Route = createFileRoute("/api/public/profile")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "saveProfile",
        summary: "Saves the caller's full name, email and phone",
        input: z.object({
          fullName: z.string().trim().min(2).max(80),
          phone: z.string().trim().regex(/^\+?[0-9 ()-]{6,24}$/),
          email: z.string().trim().max(200).optional(),
        }),
        output: Profile,
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("profiles")
            .upsert(
              { user_id: userId, full_name: input.fullName, phone: input.phone, email: input.email ?? "" },
              { onConflict: "user_id" },
            )
            .select("full_name, email, phone")
            .single();
          if (error) throw error;
          return { fullName: data.full_name, email: data.email, phone: data.phone };
        },
      }),
    ),
  },
});
