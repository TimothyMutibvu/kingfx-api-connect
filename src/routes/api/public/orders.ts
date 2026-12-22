import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { SideSchema, SymbolSchema, Trade } from "@/lib/api-schemas/kingfx";
import { autoTradeBlock } from "@/lib/trading-rules";

const COLUMNS =
  "id, provider, is_demo, symbol, side, source, size, entry_price, stop_loss, take_profit, created_at" as const;

const toTrade = (row: {
  id: string;
  provider: string;
  is_demo: boolean;
  symbol: string;
  side: string;
  source: string;
  size: number;
  entry_price: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  created_at: string;
}) => ({
  id: row.id,
  provider: row.provider,
  isDemo: row.is_demo,
  symbol: row.symbol,
  side: row.side,
  source: row.source,
  size: Number(row.size),
  entryPrice: row.entry_price === null ? null : Number(row.entry_price),
  stopLoss: row.stop_loss === null ? null : Number(row.stop_loss),
  takeProfit: row.take_profit === null ? null : Number(row.take_profit),
  createdAt: new Date(row.created_at).toISOString(),
});

export const Route = createFileRoute("/api/public/orders")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTrades",
        summary: "The caller's newest orders placed from the app",
        output: z.object({ trades: z.array(Trade) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("trades")
            .select(COLUMNS)
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .limit(50);
          if (error) throw error;
          return { trades: data.map(toTrade) };
        },
      }),
      apiPost({
        name: "placeOrder",
        summary: "Places a market order on the account in use, sized at 1% risk with take profit at 1:2",
        input: z.object({
          symbol: SymbolSchema,
          side: SideSchema,
          source: z.enum(["manual", "auto"]),
          // Price distance from entry to the stop loss, from the last swing on the chart.
          stopDistance: z.number().positive().max(100000),
          // The app sends true only after the person confirmed trading with real money.
          confirmReal: z.boolean().optional(),
        }),
        output: Trade,
        handler: async ({ input, supabase, userId }) => {
          const broker = await import("@/lib/brokers/index.server");
          await broker.requireLicense(supabase, userId);
          const connection = await broker.activeConnection(supabase, userId);
          if (!connection) throw apiError(400, "Connect a broker account first.");
          if (!connection.isDemo && input.confirmReal !== true) {
            throw apiError(409, "This is a real-money account. Confirm before trading.");
          }

          if (input.source === "auto") {
            // The daily limits are checked here, against the broker, so a phone cannot skip them.
            const [live, autoTrades] = await Promise.all([
              broker.snapshot(connection),
              broker.autoTradesToday(supabase, userId, connection),
            ]);
            const block = autoTradeBlock({ autoTradesToday: autoTrades, dailyPnl: live.dailyPnl });
            if (block) throw apiError(409, block);
            if (live.positions.some((position) => position.symbol.toUpperCase().startsWith(input.symbol))) {
              throw apiError(409, "Auto Trade already has an open position on this symbol.");
            }
          }

          const result = await broker.placeOrder(connection, {
            symbol: input.symbol,
            side: input.side,
            stopDistance: input.stopDistance,
          });
          const { data, error } = await supabase
            .from("trades")
            .insert({
              user_id: userId,
              provider: connection.provider,
              account_id: connection.accountId,
              is_demo: connection.isDemo,
              symbol: input.symbol,
              side: input.side,
              source: input.source,
              size: result.size,
              entry_price: result.entryPrice,
              stop_loss: result.stopLoss,
              take_profit: result.takeProfit,
              broker_ref: result.brokerRef,
            })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          return toTrade(data);
        },
      }),
    ),
  },
});
