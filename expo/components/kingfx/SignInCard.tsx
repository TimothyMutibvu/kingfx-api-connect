import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { LovableAuthError, signIn } from "@/lib/lovable-auth-phone";
import { useThemeColors } from "@/lib/theme";

export function signInMessage(error: unknown): string {
  if (!(error instanceof LovableAuthError)) return "Something went wrong. Try again.";
  switch (error.code) {
    case "web_preview":
      return "Your browser blocked the sign-in window. Allow pop-ups for this preview, then try again.";
    case "native_module_missing":
      return "This build of the app is older than sign-in. Install the latest build, then try again.";
    case "not_configured":
      return "Sign-in is not set up in this build of the app.";
    case "network":
      return "Could not reach the sign-in service. Check your connection, then try again.";
    default:
      return "Sign-in did not complete. Try again.";
  }
}

/** Asks a signed-out person to sign in or create an account; both happen on the same sign-in page. */
export function SignInCard({ reason }: { reason: string }) {
  const colors = useThemeColors();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  function start() {
    // signIn must start inside the tap, before anything is awaited, or the browser blocks its window.
    const pending = signIn();
    setBusy(true);
    setError(null);
    pending.catch((caught: unknown) => setError(caught)).finally(() => setBusy(false));
  }

  return (
    <View className="gap-item rounded-card bg-card p-inset">
      <Text className="text-[17px] font-semibold">Sign in to trade</Text>
      <Text variant="caption" className="text-[15px] leading-[21px]">
        {reason}
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={start}
        className="mt-inline min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
      >
        {busy ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <Text className="text-[17px] font-semibold text-primary-foreground">Sign in or create account</Text>
        )}
      </Pressable>
      {error ? <Text className="text-[15px] text-destructive">{signInMessage(error)}</Text> : null}
    </View>
  );
}
