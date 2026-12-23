import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";

import { CandleChart } from "@/components/kingfx/CandleChart";
import { Popup, type PopupContent } from "@/components/kingfx/Popup";
import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { errorInfo, type Side, useKingFx } from "@/lib/kingfx";
import { SIM_MESSAGE } from "@/lib/sim";
import { useCandles, useQuotes } from "@/lib/market";
import { useTabScreenPadding } from "@/lib/screen";
import { analyze } from "@/lib/strategy";
import { FX_SYMBOLS, formatPrice, symbolByCode } from "@/lib/symbols-fx";
import { useThemeColors } from "@/lib/theme";

const TIMEFRAMES = [
  { label: "M1", value: "60" },
  { label: "M5", value: "300" },
  { label: "M15", value: "900" },
] as const;
type Timeframe = (typeof TIMEFRAMES)[number]["value"];

const tabular = { fontVariant: ["tabular-nums" as const] };

const TREND_TEXT = {
  up: "Uptrend · HH + HL · buy only",
  down: "Downtrend · LH + LL · sell only",
  range: "No clear trend",
} as const;

export default function ChartScreen() {
  const padding = useTabScreenPadding();
  const colors = useThemeColors();
  const toast = useToast();
  const { symbol, setSymbol, session, me, account, order } = useKingFx();
  const [timeframe, setTimeframe] = useState<Timeframe>("60");
  const [pending, setPending] = useState<Side | null>(null);
  const [confirm, setConfirm] = useState<Side | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [popup, setPopup] = useState<PopupContent | null>(null);

  const info = symbolByCode(symbol);
  const feed = useCandles(info.deriv, Number(timeframe));
  const quote = useQuotes([info.deriv])[info.deriv];
  const reading = useMemo(() => analyze(feed.candles.slice(0, -1)), [feed.candles]);
  const lastClose = feed.candles[feed.candles.length - 1]?.close ?? null;
  const bid = quote?.tick?.bid ?? lastClose;
  const ask = quote?.tick?.ask ?? lastClose;

  const signedIn = session.status === "signedIn";
  const ready = signedIn && me?.license.active === true && account?.connected === true;
  const real = account?.connected === true && !account.isDemo;

  async function place(side: Side) {
    if (reading.stopDistance === null) {
      setProblem("The chart is still loading. Try again in a moment.");
      return;
    }
    setConfirm(null);
    setProblem(null);
    setPending(side);
    try {
      const result = await order({
        symbol,
        side,
        stopDistance: reading.stopDistance,
        confirmReal: real,
        price: side === "buy" ? ask : bid,
      });
      if (result.simulated) {
        setPopup({
          title: "Deriv not connected",
          code: result.failure.code,
          message: result.failure.message,
          note: `${SIM_MESSAGE}. See it on the Trade tab. Use Reconnect Deriv on the Account tab to trade for real.`,
        });
      } else {
        toast.show({ message: `${side === "buy" ? "Bought" : "Sold"} ${result.trade.symbol}` });
      }
    } catch (error) {
      const failure = errorInfo(error);
      if (failure.code) setPopup({ title: "Order not placed", code: failure.code, message: failure.message });
      else setProblem(failure.message);
    } finally {
      setPending(null);
    }
  }

  function tap(side: Side) {
    setProblem(null);
    if (!ready) {
      setConfirm(null);
      setProblem(
        !signedIn
          ? "Sign in to place trades."
          : me?.license.active !== true
            ? "Activate your KingFX product key to place trades."
            : "Connect a broker account to place trades.",
      );
      return;
    }
    if (real) setConfirm(side);
    else void place(side);
  }

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={padding}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} className="-mx-margin px-margin">
        {FX_SYMBOLS.map((item) => {
          const selected = item.code === symbol;
          return (
            <Pressable
              key={item.code}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setSymbol(item.code)}
              className={`min-h-[44px] items-center justify-center rounded-full px-4 active:opacity-70 ${selected ? "bg-primary" : "bg-secondary"}`}
            >
              <Text className={`text-[15px] font-semibold ${selected ? "text-primary-foreground" : "text-foreground"}`}>
                {item.code}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View className="mt-inset flex-row items-end">
        <View className="flex-1">
          <Text variant="caption" className="text-[13px]">
            {info.name}
          </Text>
          <Text style={tabular} accessibilityRole="header" className="text-[40px] font-bold leading-[48px]">
            {formatPrice(bid, info.digits)}
          </Text>
        </View>
        <View className="mb-stack w-[150px]">
          <SegmentedControl options={[...TIMEFRAMES]} value={timeframe} onChange={setTimeframe} />
        </View>
      </View>

      <View className="mt-stack flex-row items-center gap-stack">
        <View
          className={`h-[8px] w-[8px] rounded-full ${reading.trend === "up" ? "bg-up" : reading.trend === "down" ? "bg-sell" : "bg-muted-foreground"}`}
        />
        <Text className="flex-1 text-[15px] font-semibold text-primary">
          {feed.closed ? "Market closed · last session shown" : TREND_TEXT[reading.trend]}
        </Text>
      </View>

      <View className="-mx-margin mt-item">
        {feed.status === "error" ? (
          <View className="h-[300px] items-center justify-center gap-item px-margin">
            <Text className="text-center text-[15px] text-muted-foreground">The chart could not load.</Text>
            <Button variant="tinted" onPress={feed.reload}>
              Retry
            </Button>
          </View>
        ) : feed.status === "loading" ? (
          <View className="h-[300px] flex-row items-end gap-[6px] px-margin pb-group">
            {[52, 80, 64, 110, 96, 140, 120, 160, 132, 176, 150, 190].map((height, index) => (
              <View key={index} style={{ height }} className="flex-1 rounded-[4px] bg-muted" />
            ))}
          </View>
        ) : (
          <CandleChart candles={feed.candles} labels={reading.labels} digits={info.digits} />
        )}
      </View>

      <View className="mt-inset flex-row gap-item">
        <TradeButton side="sell" price={formatPrice(bid, info.digits)} busy={pending === "sell"} disabled={pending !== null} onPress={() => tap("sell")} spinner={colors.foreground} />
        <TradeButton side="buy" price={formatPrice(ask, info.digits)} busy={pending === "buy"} disabled={pending !== null} onPress={() => tap("buy")} spinner={colors.foreground} />
      </View>

      {confirm ? (
        <View className="mt-item gap-item rounded-card bg-card p-inset">
          <Text className="text-[17px] font-semibold">
            {confirm === "buy" ? "Buy" : "Sell"} {symbol} with real money?
          </Text>
          <Text variant="caption" className="text-[15px] leading-[21px]">
            This order goes to your real account and risks 1% of its balance.
          </Text>
          <View className="flex-row gap-item">
            <Button variant="tinted" className="flex-1" onPress={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button className="flex-1" onPress={() => void place(confirm)}>
              {confirm === "buy" ? "Confirm buy" : "Confirm sell"}
            </Button>
          </View>
        </View>
      ) : null}

      {problem ? (
        <View className="mt-item gap-item rounded-card bg-card p-inset">
          <Text className="text-[15px] leading-[21px]">{problem}</Text>
          {!ready ? (
            <Button variant="tinted" onPress={() => router.navigate(signedIn ? "/account" : "/trade")}>
              {signedIn ? "Open Account" : "Sign in"}
            </Button>
          ) : null}
        </View>
      ) : null}

      <Popup content={popup} onClose={() => setPopup(null)} />

      <Text variant="caption" className="mt-inset text-[13px] leading-[18px]">
        Each trade risks 1% of the balance with take profit at twice the risk.
        {account?.connected ? ` Trading on your ${account.isDemo ? "demo" : "real"} account.` : ""}
      </Text>
    </ScrollView>
  );
}

function TradeButton(props: { side: Side; price: string; busy: boolean; disabled: boolean; onPress: () => void; spinner: string }) {
  const sell = props.side === "sell";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${sell ? "Sell" : "Buy"} at ${props.price}`}
      disabled={props.disabled}
      onPress={props.onPress}
      className={`min-h-[68px] flex-1 items-center justify-center rounded-control active:opacity-80 ${sell ? "bg-sell-fill" : "bg-buy-fill"} ${props.disabled && !props.busy ? "opacity-50" : ""}`}
    >
      {props.busy ? (
        <ActivityIndicator color={props.spinner} />
      ) : (
        <>
          <Text className="text-[13px] font-semibold text-foreground">{sell ? "SELL" : "BUY"}</Text>
          <Text style={tabular} className="text-[20px] font-bold text-foreground">
            {props.price}
          </Text>
        </>
      )}
    </Pressable>
  );
}
