import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { listUsers, type ListUsersOutput, setUserBlocked } from "@/lib/api.gen";
import { errorMessage } from "@/lib/kingfx";
import { space } from "@/lib/theme";

type Member = ListUsersOutput["users"][number];

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export default function UsersScreen() {
  const insets = useSafeAreaInsets();
  const [users, setUsers] = useState<Member[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setUsers((await listUsers()).users);
      setProblem(null);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function block(member: Member, blocked: boolean) {
    setConfirm(null);
    setWorking(member.id);
    try {
      await setUserBlocked({ id: member.id, blocked });
      await load();
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setWorking(null);
    }
  }

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group }}
      data={users ?? []}
      keyExtractor={(member) => member.id}
      ListHeaderComponent={
        <View>
          <Text variant="caption" className="text-[15px] leading-[21px]">
            Everyone who created a KingFX account. Block a member who shares their key.
          </Text>
          {problem ? (
            <View className="mt-item gap-item">
              <Text className="text-[15px] text-destructive">{problem}</Text>
              <Button variant="tinted" onPress={() => void load()}>
                Retry
              </Button>
            </View>
          ) : null}
          {users === null && !problem ? <View className="mt-item h-[72px] rounded-control bg-muted" /> : null}
        </View>
      }
      ListEmptyComponent={
        users !== null ? (
          <Text variant="caption" className="mt-item text-[15px]">
            No members yet. They appear here after they create an account.
          </Text>
        ) : undefined
      }
      ItemSeparatorComponent={Separator}
      renderItem={({ item }) => (
        <View className="py-item">
          <View className="flex-row items-start gap-item">
            <View className="flex-1">
              <Text className="text-[17px] font-semibold">{item.fullName}</Text>
              <Text selectable variant="caption" className="text-[13px]">
                {item.email || "No email"} · {item.phone}
              </Text>
              <Text selectable variant="caption" className="text-[13px]">
                Key: {item.keyCode ?? "none"}
              </Text>
              <Text variant="caption" className="text-[13px]">
                Expiry: {item.keyCode === null ? "none" : item.lifetime ? "Lifetime" : item.expiresAt ? date(item.expiresAt) : "none"}
              </Text>
            </View>
            <Text className={`text-[15px] font-semibold ${item.status === "Active" ? "text-up" : "text-sell"}`}>{item.status}</Text>
          </View>
          {confirm === item.id ? (
            <View className="mt-stack flex-row gap-item">
              <Button variant="tinted" className="flex-1" onPress={() => setConfirm(null)}>
                Cancel
              </Button>
              <Pressable
                accessibilityRole="button"
                onPress={() => void block(item, true)}
                className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-destructive px-4 active:opacity-80"
              >
                <Text className="font-semibold text-destructive-foreground">Block member</Text>
              </Pressable>
            </View>
          ) : (
            <Button
              variant={item.blocked ? "tinted" : "ghost"}
              className="mt-stack"
              disabled={working !== null}
              onPress={() => (item.blocked ? void block(item, false) : setConfirm(item.id))}
            >
              {working === item.id ? "Saving…" : item.blocked ? "Unblock" : "Block"}
            </Button>
          )}
        </View>
      )}
    />
  );
}

function Separator() {
  return <View className="h-hairline bg-border" />;
}
