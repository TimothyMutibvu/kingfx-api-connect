import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useKingFx } from "@/lib/kingfx";
import { SIM_MESSAGE, simProfit } from "@/lib/sim";
import { formatMoney, formatPrice, symbolByCode } from "@/lib/symbols-fx";

const tabular = { fontVariant: ["tabular-nums" as const] };

/** Practice trades opened while Deriv could not be reached, with a profit that follows the live price. */
export function SimTrades() {
  const { sims, simPrices, closeSim } = useKingFx();
  if (sims.length === 0) return null;
  return (
    <View className="mt-group">
      <Text className="text-[20px] font-bold">Simulated trades</Text>
      <View className="mt-stack rounded-control bg-secondary p-item">
        <Text className="text-[15px] font-semibold leading-[21px] text-primary">{SIM_MESSAGE}</Text>
        <Text variant="caption" className="mt-inline text-[13px] leading-[18px]">
          These are practice only. No order was sent to Deriv and no money moves.
        </Text>
      </View>
      {sims.map((trade, index) => {
        const info = symbolByCode(trade.symbol);
        const price = simPrices[trade.symbol] ?? null;
        const profit = price === null ? 0 : simProfit(trade, price);
        return (
          <View key={trade.id} className={`flex-row items-center py-item ${index > 0 ? "border-t-hairline border-border" : ""}`}>
            <View className="flex-1">
              <Text className="text-[17px] font-semibold">
                <Text className={`text-[17px] font-semibold ${trade.side === "sell" ? "text-sell" : "text-buy"}`}>
                  {trade.side === "sell" ? "SELL" : "BUY"}
                </Text>{" "}
                {trade.symbol}
              </Text>
              <Text style={tabular} variant="caption" className="text-[13px]">
                Simulated · stake {formatMoney(trade.stake)} at {formatPrice(trade.entry, info.digits)}
              </Text>
            </View>
            <Text style={tabular} className={`mr-item text-[17px] font-semibold ${profit < 0 ? "text-sell" : "text-up"}`}>
              {price === null ? "…" : formatMoney(profit)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Close simulated ${trade.symbol} trade`}
              onPress={() => closeSim(trade.id)}
              className="min-h-[44px] min-w-[64px] items-center justify-center rounded-control bg-secondary px-3 active:opacity-70"
            >
              <Text className="text-[15px] font-semibold">Close</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
