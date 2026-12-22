import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#0a0a0b",
    foreground: "#f5f3ec",
    card: "#151517",
    cardForeground: "#f5f3ec",
    primary: "#f2c230",
    primaryForeground: "#14110a",
    secondary: "#1f1f22",
    secondaryForeground: "#f5f3ec",
    muted: "#1f1f22",
    mutedForeground: "#a09c92",
    destructive: "#ff5b52",
    destructiveForeground: "#14110a",
    border: "#2a2a2e",
    input: "#1f1f22",
    buy: "#4d94ff",
    sell: "#ff6b62",
    up: "#2fbf71",
    buyFill: "#1f6feb",
    sellFill: "#d93a32",
  },
  dark: {
    background: "#0a0a0b",
    foreground: "#f5f3ec",
    card: "#151517",
    cardForeground: "#f5f3ec",
    primary: "#f2c230",
    primaryForeground: "#14110a",
    secondary: "#1f1f22",
    secondaryForeground: "#f5f3ec",
    muted: "#1f1f22",
    mutedForeground: "#a09c92",
    destructive: "#ff5b52",
    destructiveForeground: "#14110a",
    border: "#2a2a2e",
    input: "#1f1f22",
    buy: "#4d94ff",
    sell: "#ff6b62",
    up: "#2fbf71",
    buyFill: "#1f6feb",
    sellFill: "#d93a32",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
