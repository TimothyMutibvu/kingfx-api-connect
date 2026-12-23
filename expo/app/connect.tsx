import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { connectBroker } from "@/lib/api.gen";
import { errorInfo, useKingFx } from "@/lib/kingfx";
import { space } from "@/lib/theme";

type Provider = "deriv" | "metaapi";

export default function ConnectScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { refreshMe } = useKingFx();
  const params = useLocalSearchParams<{ reconnect?: string; provider?: string; broker?: string; server?: string }>();
  const reconnecting = params.reconnect === "deriv";
  // Coming from the Brokers screen, the broker is already chosen.
  const chosen = params.provider === "deriv" || params.provider === "metaapi" ? params.provider : null;
  const [provider, setProvider] = useState<Provider>(chosen ?? "deriv");
  const [token, setToken] = useState("");
  const [appId, setAppId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const complete = token.trim().length >= 8 && (provider === "deriv" ? appId.trim() !== "" : accountId.trim() !== "");

  async function connect() {
    setBusy(true);
    setProblem(null);
    try {
      const result = await connectBroker(
        provider === "deriv"
          ? { provider, token: token.trim(), appId: appId.trim() }
          : { provider, token: token.trim(), accountId: accountId.trim() },
      );
      await refreshMe();
      const inUse = result.connections.find((connection) => connection.isActive);
      toast.show({ message: inUse ? `Connected · using your ${inUse.isDemo ? "demo" : "real"} account` : "Connected" });
      if (chosen && router.canDismiss()) router.dismissAll();
      else router.back();
    } catch (error) {
      const failure = errorInfo(error);
      if (failure.code) console.error("[KingFX] connect failed", failure.code, failure.message);
      setProblem(failure.code ? `${failure.message} (Error code: ${failure.code})` : failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group }}
      >
        {reconnecting ? (
          <Text className="text-[20px] font-bold">Reconnect Deriv</Text>
        ) : chosen ? (
          <View>
            <Text className="text-[20px] font-bold">{params.broker ?? (chosen === "deriv" ? "Deriv" : "Broker")}</Text>
            {params.server ? (
              <Text variant="caption" className="text-[13px]">
                {params.server}
              </Text>
            ) : null}
          </View>
        ) : (
          <SegmentedControl
            options={[
              { label: "Deriv", value: "deriv" },
              { label: "MetaApi", value: "metaapi" },
            ]}
            value={provider}
            onChange={(next) => {
              setProvider(next);
              setProblem(null);
            }}
          />
        )}

        <Text variant="caption" className="mt-inset text-[15px] leading-[21px]">
          {reconnecting
            ? "The old Deriv token was cleared. Enter a new API token with the Trade permission and your App ID. KingFX authorizes with Deriv again before saving them."
            : provider === "deriv"
            ? "Create an API token with the Trade permission in your Deriv account, and register an application to get its App ID. Every demo and real account of the token is added."
            : "For Exness, XM, FTMO and other MT4 or MT5 brokers. Add your trading account at metaapi.cloud, then paste its API token and Account ID here."}
        </Text>

        <View className="mt-inset gap-item">
          <View className="gap-inline">
            <Text className="text-[15px] font-semibold">{provider === "deriv" ? "Deriv API token" : "MetaApi token"}</Text>
            <Input
              value={token}
              onChangeText={setToken}
              placeholder="Paste the token"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              accessibilityLabel={provider === "deriv" ? "Deriv API token" : "MetaApi token"}
            />
          </View>
          {provider === "deriv" ? (
            <View className="gap-inline">
              <Text className="text-[15px] font-semibold">Deriv App ID</Text>
              <Input
                value={appId}
                onChangeText={setAppId}
                placeholder="From your Deriv application"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Deriv App ID"
              />
            </View>
          ) : (
            <View className="gap-inline">
              <Text className="text-[15px] font-semibold">MetaApi Account ID</Text>
              <Input
                value={accountId}
                onChangeText={setAccountId}
                placeholder="e.g. 865d3a4d-3803-486d-bdf3-a85679d9fad2"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="MetaApi Account ID"
              />
            </View>
          )}
        </View>

        {problem ? <Text className="mt-item text-[15px] leading-[21px] text-destructive">{problem}</Text> : null}

        <Button className={`mt-inset min-h-[52px] ${!complete || busy ? "opacity-50" : ""}`} disabled={!complete || busy} onPress={() => void connect()}>
          {busy ? "Checking with the broker…" : "Connect"}
        </Button>

        <Text variant="caption" className="mt-inset text-[13px] leading-[18px]">
          The token is checked with the broker, stored encrypted and never shown again. Your MT5 master password is
          never needed. You can revoke the token at the broker at any time.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
