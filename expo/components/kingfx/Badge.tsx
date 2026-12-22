import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/utils";

/** A small label for an account's kind: demo money or real money. */
export function AccountBadge({ demo }: { demo: boolean }) {
  return (
    <View className={cn("rounded-full px-3 py-1", demo ? "bg-secondary" : "bg-destructive/20")}>
      <Text className={cn("text-[13px] font-semibold", demo ? "text-muted-foreground" : "text-destructive")}>
        {demo ? "DEMO" : "REAL MONEY"}
      </Text>
    </View>
  );
}
