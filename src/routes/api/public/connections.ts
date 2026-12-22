import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { Connection, Provider } from "@/lib/api-schemas/kingfx";

export const Route = createFileRoute("/api/public/connections")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "connectBroker",
        summary: "Checks a broker token with the broker and stores the connection, encrypted",
        input: z.object({
          provider: Provider,
          token: z.string().trim().min(8).max(4000),
          // MetaApi: the account to trade. Deriv: every account of the token is added.
          accountId: z.string().trim().max(64).optional(),
          // Deriv: the registered application ID sent with every call.
          appId: z.string().trim().regex(/^[A-Za-z0-9_-]{1,40}$/).optional(),
        }),
        output: z.object({ connections: z.array(Connection) }),
        handler: async ({ input, supabase, userId }) => {
          const { brokerCall, requireLicense } = await import("@/lib/brokers/index.server");
          const { encryptToken } = await import("@/lib/brokers/crypto.server");
          await requireLicense(supabase, userId);

          const tokenCipher = await encryptToken(input.token);
          let rows: {
            provider: string;
            account_id: string;
            app_id: string | null;
            region: string | null;
            label: string;
            currency: string;
            is_demo: boolean;
          }[];

          if (input.provider === "deriv") {
            const appId = input.appId;
            if (!appId) throw apiError(400, "Enter your Deriv App ID.");
            const { derivListAccounts } = await import("@/lib/brokers/deriv.server");
            const accounts = await brokerCall(() => derivListAccounts({ token: input.token, appId }));
            if (accounts.length === 0) throw apiError(400, "This Deriv token has no trading accounts.");
            rows = accounts.map((account) => ({
              provider: "deriv",
              account_id: account.accountId,
              app_id: appId,
              region: null,
              label: `Deriv ${account.isDemo ? "Demo" : "Real"} · ${account.accountId}`,
              currency: account.currency,
              is_demo: account.isDemo,
            }));
          } else {
            const accountId = input.accountId;
            if (!accountId) throw apiError(400, "Enter your MetaApi Account ID.");
            const { metaLookup } = await import("@/lib/brokers/metaapi.server");
            const info = await brokerCall(() => metaLookup(input.token, accountId));
            rows = [
              {
                provider: "metaapi",
                account_id: accountId,
                app_id: null,
                region: info.region,
                label: info.label,
                currency: info.currency,
                is_demo: info.isDemo,
              },
            ];
          }

          // The newly connected account becomes the one in use; a demo account when there is one.
          const inUse = rows.find((row) => row.is_demo) ?? rows[0];
          const off = await supabase.from("broker_connections").update({ is_active: false }).eq("user_id", userId);
          if (off.error) throw off.error;
          const { data, error } = await supabase
            .from("broker_connections")
            .upsert(
              rows.map((row) => ({ ...row, user_id: userId, token_cipher: tokenCipher, is_active: row === inUse })),
              { onConflict: "user_id,provider,account_id" },
            )
            .select("id, provider, account_id, label, currency, is_demo, is_active");
          if (error) throw error;
          return {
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
