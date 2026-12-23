import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { createKey, deleteKey, listKeys, type ListKeysOutput, setKeyActive } from "@/lib/api.gen";
import { errorMessage } from "@/lib/kingfx";
import { space } from "@/lib/theme";

type Key = ListKeysOutput["keys"][number];

const DURATIONS = [
  { label: "1 month", days: 30 },
  { label: "3 months", days: 90 },
  { label: "6 months", days: 180 },
  { label: "1 year", days: 365 },
  { label: "Lifetime", days: null },
] as const;

const durationLabel = (days: number | null) => DURATIONS.find((d) => d.days === days)?.label ?? `${days} days`;

export default function KeysScreen() {
  const insets = useSafeAreaInsets();
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [days, setDays] = useState<number | null>(30);
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function toggle(key: Key) {
    setWorking(key.id);
    try {
      await setKeyActive({ id: key.id, active: !key.active });
      setKeys((current) => (current ?? []).map((item) => (item.id === key.id ? { ...item, active: !key.active } : item)));
      setProblem(null);
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setWorking(null);
    }
  }

  async function remove(key: Key) {
    setDeleting(null);
    setWorking(key.id);
    try {
      await deleteKey({ id: key.id });
      setKeys((current) => (current ?? []).filter((item) => item.id !== key.id));
      setProblem(null);
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setWorking(null);
    }
  }

  const load = useCallback(async () => {
    try {
      setKeys((await listKeys()).keys);
      setProblem(null);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function generate() {
    setBusy(true);
    try {
      const key = await createKey({ durationDays: days });
      setKeys((current) => [key, ...(current ?? [])]);
      setProblem(null);
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group }}
      data={keys ?? []}
      keyExtractor={(key) => key.id}
      ListHeaderComponent={
        <View>
          <Text className="text-[15px] font-semibold">Key type</Text>
          <View className="mt-stack flex-row flex-wrap gap-stack">
            {DURATIONS.map((duration) => {
              const selected = duration.days === days;
              return (
                <Pressable
                  key={duration.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setDays(duration.days)}
                  className={`min-h-[44px] items-center justify-center rounded-full px-4 active:opacity-70 ${selected ? "bg-primary" : "bg-secondary"}`}
                >
                  <Text className={`text-[15px] font-semibold ${selected ? "text-primary-foreground" : "text-foreground"}`}>
                    {duration.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Button className={`mt-inset min-h-[52px] ${busy ? "opacity-50" : ""}`} disabled={busy} onPress={() => void generate()}>
            {busy ? "Creating…" : "Generate key"}
          </Button>
          <Text variant="caption" className="mt-stack text-[13px]">
            Max devices per key: 1. A key works for one account on the device it was activated on.
          </Text>
          {problem ? (
            <View className="mt-item gap-item">
              <Text className="text-[15px] text-destructive">{problem}</Text>
              {keys === null ? (
                <Button variant="tinted" onPress={() => void load()}>
                  Retry
                </Button>
              ) : null}
            </View>
          ) : null}
          <Text className="mt-group text-[20px] font-bold">Keys</Text>
          {keys === null && !problem ? <View className="mt-stack h-[56px] rounded-control bg-muted" /> : null}
        </View>
      }
      ListEmptyComponent={
        keys !== null ? (
          <Text variant="caption" className="mt-stack text-[15px]">
            No keys yet. Generate one and send it to a customer.
          </Text>
        ) : undefined
      }
      ItemSeparatorComponent={Separator}
      renderItem={({ item }) => (
        <View className="py-item">
          <View className="flex-row items-center gap-item">
            <View className="flex-1">
              <Text selectable style={{ fontVariant: ["tabular-nums"] }} className="text-[17px] font-semibold">
                {item.code}
              </Text>
              <Text variant="caption" className="text-[13px]">
                {durationLabel(item.durationDays)} · 1 device
                {item.used && item.expiresAt ? ` · until ${new Date(item.expiresAt).toLocaleDateString()}` : ""}
              </Text>
              {item.used ? (
                <Text variant="caption" className="text-[13px]">
                  Used by {item.userName ?? "a member"}
                  {item.userEmail ? ` · ${item.userEmail}` : ""}
                </Text>
              ) : null}
            </View>
            <Text className={`text-[15px] font-semibold ${!item.active ? "text-sell" : item.used ? "text-muted-foreground" : "text-up"}`}>
              {!item.active ? "Deactivated" : item.used ? "Used" : "Unused"}
            </Text>
          </View>
          {deleting === item.id ? (
            <View className="mt-stack gap-stack">
              {item.used ? <Text className="text-[15px]">The member using this key will lose access.</Text> : null}
              <View className="flex-row gap-item">
                <Button variant="tinted" className="flex-1" onPress={() => setDeleting(null)}>
                  Keep
                </Button>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void remove(item)}
                  className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-destructive px-4 active:opacity-80"
                >
                  <Text className="font-semibold text-destructive-foreground">Delete key</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View className="mt-stack flex-row gap-item">
              <Button variant="tinted" className="flex-1" disabled={working !== null} onPress={() => void toggle(item)}>
                {working === item.id ? "Saving…" : item.active ? "Deactivate" : "Activate"}
              </Button>
              <Button variant="ghost" className="flex-1" disabled={working !== null} onPress={() => setDeleting(item.id)}>
                Delete
              </Button>
            </View>
          )}
        </View>
      )}
    />
  );
}

function Separator() {
  return <View className="h-hairline bg-border" />;
}
