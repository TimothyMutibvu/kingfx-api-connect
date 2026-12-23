import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { redeemKey } from "@/lib/api.gen";
import { getDeviceId } from "@/lib/device";
import { errorMessage, useKingFx } from "@/lib/kingfx";
import { space } from "@/lib/theme";

export default function ActivateScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { refreshMe } = useKingFx();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function activate() {
    setBusy(true);
    setProblem(null);
    try {
      await redeemKey({ code: code.replace(/\s+/g, ""), deviceId: await getDeviceId() });
      await refreshMe();
      toast.show({ message: "KingFX activated" });
      router.back();
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const complete = code.trim().length >= 6;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group }}
      >
        <Text variant="caption" className="text-[15px] leading-[21px]">
          Enter the product key you received from KingFX. Each key works for one account.
        </Text>
        <Input
          className="mt-inset"
          value={code}
          onChangeText={setCode}
          placeholder="KINGFX-XXXX-XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Product key"
        />
        {problem ? <Text className="mt-item text-[15px] text-destructive">{problem}</Text> : null}
        <Button className={`mt-inset min-h-[52px] ${!complete || busy ? "opacity-50" : ""}`} disabled={!complete || busy} onPress={() => void activate()}>
          {busy ? "Activating…" : "Activate KingFX"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
