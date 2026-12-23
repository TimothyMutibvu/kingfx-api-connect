import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { type BrokerEntry, findBrokers } from "@/lib/brokers-list";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

function open(broker: BrokerEntry) {
  router.push({ pathname: "/connect", params: { provider: broker.via, broker: broker.company, server: broker.server } });
}

export default function BrokersScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const [query, setQuery] = useState("");
  const [manual, setManual] = useState(false);
  const [server, setServer] = useState("");
  const brokers = useMemo(() => findBrokers(query), [query]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group }}
        data={brokers}
        keyExtractor={(broker) => broker.server}
        ListHeaderComponent={
          <View className="mb-stack min-h-[48px] flex-row items-center gap-stack rounded-control bg-input px-3">
            <SymbolView {...symbolProps("magnifyingglass")} tintColor={colors.mutedForeground} size={20} />
            <Input
              className="flex-1 bg-transparent px-0"
              value={query}
              onChangeText={setQuery}
              placeholder="Find broker"
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Find broker"
            />
          </View>
        }
        ListEmptyComponent={
          <Text variant="caption" className="py-inset text-[15px]">
            No broker matches “{query.trim()}”. Use the button below to type its server name.
          </Text>
        }
        ItemSeparatorComponent={Separator}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.company}, ${item.server}`}
            onPress={() => open(item)}
            className="min-h-[64px] flex-row items-center gap-item py-stack active:opacity-70"
          >
            <View className="h-[44px] w-[44px] items-center justify-center rounded-control bg-secondary">
              <Text className="text-[17px] font-bold text-primary">{item.company.charAt(0)}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-[17px] font-semibold">{item.company}</Text>
              <Text variant="caption" className="text-[13px]">
                {item.server}
              </Text>
            </View>
            <SymbolView {...symbolProps("chevron.right")} tintColor={colors.mutedForeground} size={18} />
          </Pressable>
        )}
        ListFooterComponent={
          <View className="mt-group gap-item">
            {manual ? (
              <View className="gap-item rounded-card bg-card p-inset">
                <Text className="text-[15px] font-semibold">Server name</Text>
                <Input
                  value={server}
                  onChangeText={setServer}
                  placeholder="e.g. Exness-MT5Real8"
                  autoCapitalize="none"
                  autoCorrect={false}
                  accessibilityLabel="Server name"
                />
                <Button
                  className={server.trim().length < 3 ? "opacity-50" : ""}
                  disabled={server.trim().length < 3}
                  onPress={() => open({ company: server.trim(), server: server.trim(), via: /deriv/i.test(server) ? "deriv" : "metaapi" })}
                >
                  Continue
                </Button>
              </View>
            ) : (
              <Button variant="tinted" className="min-h-[52px]" onPress={() => setManual(true)}>
                CAN'T FIND YOUR BROKER?
              </Button>
            )}
            <Text variant="caption" className="text-[13px] leading-[18px]">
              The application may feature brokerage companies which may not be regulated in your country. Exercise
              caution and check a broker's licence before you trade with it.
            </Text>
          </View>
        }
      />
    </KeyboardAvoidingView>
  );
}

function Separator() {
  return <View className="h-hairline bg-border" />;
}
