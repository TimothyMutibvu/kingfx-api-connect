import { router } from "expo-router";
import { FlatList, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useKingFx } from "@/lib/kingfx";
import { useQuotes } from "@/lib/market";
import { useTabScreenPadding } from "@/lib/screen";
import { FX_SYMBOLS, formatPrice, type FxSymbol } from "@/lib/symbols-fx";

const FEED_CODES = FX_SYMBOLS.map((symbol) => symbol.deriv);
const tabular = { fontVariant: ["tabular-nums" as const] };

export default function QuotesScreen() {
  const padding = useTabScreenPadding();
  const { setSymbol, auto } = useKingFx();
  const quotes = useQuotes(FEED_CODES);

  function open(symbol: FxSymbol) {
    setSymbol(symbol.code);
    router.navigate("/chart");
  }

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={padding}
      data={FX_SYMBOLS}
      keyExtractor={(symbol) => symbol.code}
      ListHeaderComponent={
        <View className="mb-item">
          <Text accessibilityRole="header" className="text-[34px] font-bold leading-[41px]">
            Quotes
          </Text>
          <View className="mt-stack flex-row items-center gap-stack">
            <View className={auto.on ? "h-[8px] w-[8px] rounded-full bg-up" : "h-[8px] w-[8px] rounded-full bg-muted-foreground"} />
            <Text variant="caption" className="flex-1 text-[15px]">
              {auto.on ? `Auto Trade is on for ${auto.symbol}` : "Auto Trade is off"}
            </Text>
          </View>
          <View className="mt-inset flex-row">
            <Text variant="caption" className="flex-1 text-[13px]">
              Symbol
            </Text>
            <Text variant="caption" className="w-[96px] text-right text-[13px]">
              Sell
            </Text>
            <Text variant="caption" className="w-[96px] text-right text-[13px]">
              Buy
            </Text>
          </View>
        </View>
      }
      ItemSeparatorComponent={Separator}
      renderItem={({ item }) => {
        const quote = quotes[item.deriv];
        const tick = quote?.tick ?? null;
        const rising = tick && quote?.previous != null ? tick.quote >= quote.previous : true;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.code}, sell ${formatPrice(tick?.bid, item.digits)}, buy ${formatPrice(tick?.ask, item.digits)}. Open chart.`}
            onPress={() => open(item)}
            className="min-h-[68px] flex-row items-center active:opacity-60"
          >
            <View className="flex-1">
              <Text className="text-[17px] font-semibold">{item.code}</Text>
              <Text variant="caption" className="text-[13px]">
                {quote?.closed ? "Market closed" : item.name}
              </Text>
            </View>
            {tick ? (
              <>
                <Text style={tabular} className={`w-[96px] text-right text-[17px] font-semibold ${rising ? "text-foreground" : "text-sell"}`}>
                  {formatPrice(tick.bid, item.digits)}
                </Text>
                <Text style={tabular} className={`w-[96px] text-right text-[17px] font-semibold ${rising ? "text-buy" : "text-foreground"}`}>
                  {formatPrice(tick.ask, item.digits)}
                </Text>
              </>
            ) : quote?.closed ? (
              <Text variant="caption" className="text-[15px]">
                Opens with the market
              </Text>
            ) : (
              <View className="flex-row gap-item">
                <View className="h-[18px] w-[76px] rounded-[6px] bg-muted" />
                <View className="h-[18px] w-[76px] rounded-[6px] bg-muted" />
              </View>
            )}
          </Pressable>
        );
      }}
      ListFooterComponent={
        <Text variant="caption" className="mt-group text-[13px] leading-[18px]">
          Live prices from Deriv. Your broker's prices can differ slightly. Trading is risky: start on a demo account.
        </Text>
      }
    />
  );
}

function Separator() {
  return <View className="h-hairline bg-border" />;
}
