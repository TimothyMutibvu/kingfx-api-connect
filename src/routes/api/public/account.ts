import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Account } from "@/lib/api-schemas/kingfx";
import { autoTradeBlock } from "@/lib/trading-rules";

export const Route = createFileRoute("/api/public/account")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getAccount",
        summary: "Live balance, equity and open positions of the account in use, read from the broker",
        output: Account,
        handler: async ({ supabase, userId }) => {
          const { activeConnection, autoTradesToday, snapshot } = await import("@/lib/brokers/index.server");
          const connection = await activeConnection(supabase, userId);
          if (!connection) {
            return {
              connected: false,
              provider: null,
              isDemo: true,
              currency: "USD",
              balance: 0,
              equity: 0,
              dailyPnl: 0,
              autoTradesToday: 0,
              autoTradeBlock: null,
              positions: [],
            };
          }
          const [live, autoTrades] = await Promise.all([
            snapshot(connection),
            autoTradesToday(supabase, userId, connection),
          ]);
          return {
            connected: true,
            provider: connection.provider,
            isDemo: connection.isDemo,
            currency: live.currency,
            balance: live.balance,
            equity: live.equity,
            dailyPnl: live.dailyPnl,
            autoTradesToday: autoTrades,
            autoTradeBlock: autoTradeBlock({ autoTradesToday: autoTrades, dailyPnl: live.dailyPnl }),
            positions: live.positions,
          };
        },
      }),
    ),
  },
});
