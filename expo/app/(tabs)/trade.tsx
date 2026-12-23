import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { AccountBadge } from "@/components/kingfx/Badge";
import { SignInCard } from "@/components/kingfx/SignInCard";
import { SimTrades } from "@/components/kingfx/SimTrades";
import { Toggle } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { closePosition, listTrades, type ListTradesOutput } from "@/lib/api.gen";
import { errorInfo, useKingFx } from "@/lib/kingfx";
import { useTabScreenPadding } from "@/lib/screen";
import { formatMoney } from "@/lib/symbols-fx";

type Trade = ListTradesOutput["trades"][number];
const tabular = { fontVariant: ["tabular-nums" as const] };

export default function TradeScreen() {
  const padding = useTabScreenPadding();
  const toast = useToast();
  const { session, me, meStatus, account, accountError, refreshMe, refreshAccount, auto, setAuto, symbol } = useKingFx();
  const [trades, setTrades] = useState<Trade[] | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const [closing, setClosing] = useState<string | null>(null);
  const [confirmAuto, setConfirmAuto] = useState(false);

  const signedIn = session.status === "signedIn";

  const loadHistory = useCallback(async () => {
    if (!signedIn) return;
    try {
      setTrades((await listTrades()).trades);
      setHistoryError(false);
    } catch {
      setHistoryError(true);
    }
  }, [signedIn]);

  useFocusEffect(
    useCallback(() => {
      void loadHistory();
      void refreshAccount();
    }, [loadHistory, refreshAccount]),
  );

  async function close(id: string) {
    setClosing(id);
    try {
      await closePosition({ id });
      toast.show({ message: "Position closed" });
      await refreshAccount();
    } catch (error) {
      const failure = errorInfo(error);
      toast.show({ message: failure.code ? `${failure.message} (${failure.code})` : failure.message });
    } finally {
      setClosing(null);
    }
  }

  function toggleAuto(on: boolean) {
    if (on && account && !account.isDemo) setConfirmAuto(true);
    else {
      setConfirmAuto(false);
      setAuto(on);
    }
  }

  const header = (
    <View>
      <Text accessibilityRole="header" className="text-[34px] font-bold leading-[41px]">
        Trade
      </Text>

      {session.status === "loading" ? (
        <View className="mt-inset h-[120px] rounded-card bg-muted" />
      ) : !signedIn ? (
        <View className="mt-inset">
          <SignInCard reason="Your balance, open positions and Auto Trade appear here once you sign in and connect a broker." />
        </View>
      ) : meStatus === "error" ? (
        <View className="mt-inset gap-item rounded-card bg-card p-inset">
          <Text className="text-[15px]">Your account details could not load.</Text>
          <Button variant="tinted" onPress={() => void refreshMe()}>
            Retry
          </Button>
        </View>
      ) : !me ? (
        <View className="mt-inset h-[120px] rounded-card bg-muted" />
      ) : !me.license.active ? (
        <View className="mt-inset gap-item rounded-card bg-card p-inset">
          <Text className="text-[17px] font-semibold">Activate KingFX</Text>
          <Text variant="caption" className="text-[15px] leading-[21px]">
            {me.license.expiresAt ? "Your product key has expired. Enter a new one to keep trading." : "Enter your product key to connect a broker and trade."}
          </Text>
          <Button onPress={() => router.push("/activate")}>Enter product key</Button>
        </View>
      ) : me.connections.length === 0 ? (
        <View className="mt-inset gap-item rounded-card bg-card p-inset">
          <Text className="text-[17px] font-semibold">Connect your broker</Text>
          <Text variant="caption" className="text-[15px] leading-[21px]">
            Use a Deriv API token, or MetaApi for Exness, XM and FTMO. Your MT5 password is never needed.
          </Text>
          <Button onPress={() => router.push("/connect")}>Connect broker</Button>
        </View>
      ) : !account ? (
        accountError ? (
          <View className="mt-inset gap-item rounded-card bg-card p-inset">
            <Text className="text-[15px] leading-[21px]">{accountError}</Text>
            <Button variant="tinted" onPress={() => void refreshAccount()}>
              Retry
            </Button>
          </View>
        ) : (
          <View className="mt-inset h-[150px] rounded-card bg-muted" />
        )
      ) : (
        <>
          <View className="mt-inset flex-row items-center justify-between">
            <Text variant="caption" className="text-[15px]">
              Balance
            </Text>
            <AccountBadge demo={account.isDemo} />
          </View>
          <Text style={tabular} className="text-[40px] font-bold leading-[48px]">
            {formatMoney(account.balance, account.currency)}
          </Text>
          <View className="mt-stack flex-row gap-group">
            <Figure label="Equity" value={formatMoney(account.equity, account.currency)} />
            <Figure label="Today" value={formatMoney(account.dailyPnl, account.currency)} tone={account.dailyPnl < 0 ? "down" : account.dailyPnl > 0 ? "up" : undefined} />
          </View>
          {accountError ? (
            <Text className="mt-stack text-[13px] text-destructive">Not updating: {accountError}</Text>
          ) : null}

          <View className="mt-group rounded-card bg-card p-inset">
            <Toggle
              label="Auto Trade"
              detail={auto.on ? `Trading ${auto.symbol} on M1` : `Will trade ${symbol} on M1`}
              value={auto.on}
              onChange={toggleAuto}
            />
            {confirmAuto ? (
              <View className="mt-item gap-item">
                <Text className="text-[15px] leading-[21px]">
                  This is a real-money account. Auto Trade will place orders by itself, each risking 1% of the balance.
                </Text>
                <View className="flex-row gap-item">
                  <Button variant="tinted" className="flex-1" onPress={() => setConfirmAuto(false)}>
                    Cancel
                  </Button>
                  <Button
                    className="flex-1"
                    onPress={() => {
                      setConfirmAuto(false);
                      setAuto(true);
                    }}
                  >
                    Turn on
                  </Button>
                </View>
              </View>
            ) : null}
            {auto.note ? <Text className="mt-stack text-[15px] text-primary">{auto.note}</Text> : null}
            {account.autoTradeBlock ? (
              <Text className="mt-stack text-[15px] text-destructive">{account.autoTradeBlock}</Text>
            ) : null}
            <Text variant="caption" className="mt-item text-[13px] leading-[18px]">
              HH + HL buys only, LH + LL sells only. 1% risk per trade, take profit 1:2, stops for the day at a $50 loss
              or after 2 trades ({account.autoTradesToday} of 2 today). It runs while the app is open.
            </Text>
          </View>

          <Text className="mt-group text-[20px] font-bold">Open positions</Text>
          {account.positions.length === 0 ? (
            <Text variant="caption" className="mt-stack text-[15px]">
              No open positions. Place a trade from the Chart tab or turn on Auto Trade.
            </Text>
          ) : (
            account.positions.map((position, index) => (
              <View key={position.id} className={`flex-row items-center py-item ${index > 0 ? "border-t-hairline border-border" : ""}`}>
                <View className="flex-1">
                  <Text className="text-[17px] font-semibold">
                    <Text className={`text-[17px] font-semibold ${position.side === "sell" ? "text-sell" : "text-buy"}`}>
                      {position.side === "sell" ? "SELL" : "BUY"}
                    </Text>{" "}
                    {position.symbol}
                  </Text>
                  <Text style={tabular} variant="caption" className="text-[13px]">
                    {account.provider === "deriv" ? `Stake ${formatMoney(position.size, account.currency)}` : `${position.size} lots`}
                    {position.entryPrice !== null ? ` at ${position.entryPrice}` : ""}
                  </Text>
                </View>
                <Text style={tabular} className={`mr-item text-[17px] font-semibold ${position.profit < 0 ? "text-sell" : "text-up"}`}>
                  {formatMoney(position.profit, account.currency)}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Close ${position.symbol} position`}
                  disabled={closing !== null}
                  onPress={() => void close(position.id)}
                  className="min-h-[44px] min-w-[64px] items-center justify-center rounded-control bg-secondary px-3 active:opacity-70"
                >
                  <Text className="text-[15px] font-semibold">{closing === position.id ? "…" : "Close"}</Text>
                </Pressable>
              </View>
            ))
          )}
        </>
      )}

      {signedIn ? <SimTrades /> : null}

      {signedIn ? <Text className="mt-group text-[20px] font-bold">History</Text> : null}
      {signedIn && historyError ? (
        <View className="mt-stack gap-item">
          <Text variant="caption" className="text-[15px]">
            Your history could not load.
          </Text>
          <Button variant="tinted" onPress={() => void loadHistory()}>
            Retry
          </Button>
        </View>
      ) : null}
      {signedIn && !historyError && trades === null ? <View className="mt-stack h-[56px] rounded-control bg-muted" /> : null}
    </View>
  );

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={padding}
      data={signedIn && !historyError ? (trades ?? []) : []}
      keyExtractor={(trade) => trade.id}
      ListHeaderComponent={header}
      ListEmptyComponent={
        signedIn && trades !== null && !historyError ? (
          <Text variant="caption" className="mt-stack text-[15px]">
            Orders you place from KingFX will be listed here.
          </Text>
        ) : undefined
      }
      ItemSeparatorComponent={Separator}
      renderItem={({ item }) => (
        <View className="min-h-[56px] flex-row items-center py-stack">
          <View className="flex-1">
            <Text className="text-[17px] font-semibold">
              <Text className={`text-[17px] font-semibold ${item.side === "sell" ? "text-sell" : "text-buy"}`}>
                {item.side === "sell" ? "SELL" : "BUY"}
              </Text>{" "}
              {item.symbol}
            </Text>
            <Text variant="caption" className="text-[13px]">
              {item.source === "auto" ? "Auto Trade" : "Manual"} · {item.isDemo ? "Demo" : "Real"} ·{" "}
              {new Date(item.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
            </Text>
          </View>
          <Text style={tabular} className="text-[15px] text-muted-foreground">
            {item.provider === "deriv" ? `Stake $${item.size.toFixed(2)}` : `${item.size} lots`}
          </Text>
        </View>
      )}
    />
  );
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <View>
      <Text variant="caption" className="text-[13px]">
        {label}
      </Text>
      <Text style={tabular} className={`text-[17px] font-semibold ${tone === "up" ? "text-up" : tone === "down" ? "text-sell" : "text-foreground"}`}>
        {value}
      </Text>
    </View>
  );
}

function Separator() {
  return <View className="h-hairline bg-border" />;
}
