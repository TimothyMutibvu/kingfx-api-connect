import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { space } from "@/lib/theme";

/** Padding for a tab screen's scroll content: clear of the status bar and of the tab bar on every platform. */
export function useTabScreenPadding() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return {
    // The iPhone's native tab bar insets the scroll view itself.
    paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
    paddingBottom: (Platform.OS === "web" ? clearance : 0) + space.group,
    paddingHorizontal: space.margin,
  };
}
