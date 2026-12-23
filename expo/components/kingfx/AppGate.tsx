// Stands in front of the app until the person is signed in, has given their details and has a working product key.
import { type ReactNode, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { signInMessage } from "@/components/kingfx/SignInCard";
import { Signature } from "@/components/kingfx/Signature";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { redeemKey, saveProfile } from "@/lib/api.gen";
import { getDeviceId } from "@/lib/device";
import { errorMessage, useKingFx } from "@/lib/kingfx";
import { signIn, signOut } from "@/lib/lovable-auth-phone";
import { space, useThemeColors } from "@/lib/theme";

const logo = require("../../assets/logo.png") as number;

export function AppGate() {
  const { session, me, meStatus, refreshMe } = useKingFx();

  let body: ReactNode;
  if (session.status === "loading") body = <Waiting />;
  else if (session.status !== "signedIn") body = <Welcome />;
  else if (!me) {
    body =
      meStatus === "error" ? (
        <Notice title="Could not load your account" text="Check your internet connection and try again." action="Retry" onAction={() => void refreshMe()} />
      ) : (
        <Waiting />
      );
  } else if (me.isOwner) return null;
  else if (me.license.reason === "blocked") {
    body = <Notice title="Account blocked" text="Your account is blocked. Contact Admin." />;
  } else if (!me.profile) body = <Details email={session.user.email ?? ""} name={session.user.name ?? ""} />;
  else if (!me.license.active) body = <KeyEntry reason={me.license.reason} />;
  else return null;

  return (
    <View style={StyleSheet.absoluteFill} className="bg-background">
      {body}
    </View>
  );
}

function Frame({ children, footer = true }: { children: ReactNode; footer?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: space.margin,
          paddingTop: insets.top + space.group,
          paddingBottom: insets.bottom + space.inset,
        }}
      >
        <View className="w-full max-w-[460px] flex-1 self-center">
          <View className="flex-1 justify-center">{children}</View>
          {footer ? <Signature className="mt-group" /> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Logo({ size }: { size: number }) {
  return (
    <Image
      source={logo}
      accessibilityLabel="KingFX logo"
      style={{ width: size, height: size, borderRadius: size * 0.22, alignSelf: "center" }}
    />
  );
}

function Waiting() {
  const colors = useThemeColors();
  return (
    <Frame footer={false}>
      <Logo size={120} />
      <ActivityIndicator className="mt-group" color={colors.primary} />
    </Frame>
  );
}

function Welcome() {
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
    <Frame>
      <Logo size={200} />
      <Text accessibilityRole="header" className="mt-group text-center text-[28px] font-bold leading-[34px]">
        Welcome to KingFX
      </Text>
      <Text variant="caption" className="mt-stack text-center text-[13px] tracking-[3px]">
        SMART AUTO TRADING
      </Text>
      <View className="mt-group gap-item">
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={start}
          className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
        >
          {busy ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text className="text-[17px] font-semibold text-primary-foreground">Create New Account</Text>
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={start}
          className="min-h-[52px] items-center justify-center rounded-control bg-secondary active:opacity-80"
        >
          <Text className="text-[17px] font-semibold text-foreground">Login</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={start} className="min-h-[44px] items-center justify-center active:opacity-70">
          <Text className="text-[15px] font-semibold text-primary">Forgot Password?</Text>
        </Pressable>
      </View>
      {error ? <Text className="mt-stack text-center text-[15px] text-destructive">{signInMessage(error)}</Text> : null}
      <Text variant="caption" className="mt-item text-center text-[13px] leading-[18px]">
        Your email and password are entered on the secure KingFX sign-in page that opens next. Reset a forgotten
        password there too.
      </Text>
    </Frame>
  );
}

function Notice(props: { title: string; text: string; action?: string; onAction?: () => void }) {
  return (
    <Frame>
      <Logo size={96} />
      <Text accessibilityRole="header" className="mt-group text-center text-[24px] font-bold">
        {props.title}
      </Text>
      <Text className="mt-stack text-center text-[17px] leading-[24px] text-destructive">{props.text}</Text>
      <View className="mt-group gap-item">
        {props.action && props.onAction ? <Button onPress={props.onAction}>{props.action}</Button> : null}
        <Button variant="ghost" onPress={() => void signOut()}>
          Sign out
        </Button>
      </View>
    </Frame>
  );
}

function Details({ email, name }: { email: string; name: string }) {
  const { refreshMe } = useKingFx();
  const [fullName, setFullName] = useState(name);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const nameOk = fullName.trim().length >= 2;
  const phoneOk = /^\+?[0-9 ()-]{6,24}$/.test(phone.trim());

  async function save() {
    if (!nameOk || !phoneOk) {
      setProblem(!nameOk ? "Enter your full name." : "Enter a phone number with digits only, such as +263 77 123 4567.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await saveProfile({ fullName: fullName.trim(), phone: phone.trim(), ...(email ? { email } : {}) });
      await refreshMe();
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Frame>
      <Logo size={96} />
      <Text accessibilityRole="header" className="mt-group text-[24px] font-bold">
        Your details
      </Text>
      {email ? (
        <Text variant="caption" className="mt-inline text-[15px]">
          Signed in as {email}
        </Text>
      ) : null}
      <View className="mt-inset gap-item">
        <View className="gap-inline">
          <Text className="text-[15px] font-semibold">Full Name</Text>
          <Input value={fullName} onChangeText={setFullName} placeholder="Your full name" autoCapitalize="words" accessibilityLabel="Full Name" />
        </View>
        <View className="gap-inline">
          <Text className="text-[15px] font-semibold">Phone</Text>
          <Input value={phone} onChangeText={setPhone} placeholder="+263 77 123 4567" keyboardType="phone-pad" accessibilityLabel="Phone" />
        </View>
      </View>
      {problem ? <Text className="mt-item text-[15px] text-destructive">{problem}</Text> : null}
      <Button className={`mt-inset min-h-[52px] ${busy ? "opacity-50" : ""}`} disabled={busy} onPress={() => void save()}>
        {busy ? "Saving…" : "Continue"}
      </Button>
      <Button variant="ghost" className="mt-stack" onPress={() => void signOut()}>
        Sign out
      </Button>
    </Frame>
  );
}

const REASON_TEXT: Record<string, string> = {
  expired: "Your product key has expired. Enter a new one. Contact Admin.",
  deactivated: "Your product key was deactivated. Contact Admin.",
  device: "This product key is already in use on another device. Each key works on 1 device. Contact Admin.",
};

function KeyEntry({ reason }: { reason: string | null }) {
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
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const complete = code.trim().length >= 6;
  const standing = reason ? REASON_TEXT[reason] : undefined;

  return (
    <Frame>
      <Logo size={96} />
      <Text accessibilityRole="header" className="mt-group text-[24px] font-bold">
        Enter your Product Key
      </Text>
      <Text variant="caption" className="mt-inline text-[15px] leading-[21px]">
        KingFX opens only with a product key from the Admin. Each key works for one account on 1 device.
      </Text>
      {standing ? <Text className="mt-item text-[15px] leading-[21px] text-destructive">{standing}</Text> : null}
      <Input
        className="mt-inset"
        value={code}
        onChangeText={setCode}
        placeholder="KINGFX-XXXX-XXXX-XXXX"
        autoCapitalize="characters"
        autoCorrect={false}
        accessibilityLabel="Product key"
      />
      {problem ? <Text className="mt-item text-[17px] font-semibold text-destructive">{problem}</Text> : null}
      <Button className={`mt-inset min-h-[52px] ${!complete || busy ? "opacity-50" : ""}`} disabled={!complete || busy} onPress={() => void activate()}>
        {busy ? "Checking…" : "Activate KingFX"}
      </Button>
      <Button variant="ghost" className="mt-stack" onPress={() => void signOut()}>
        Sign out
      </Button>
    </Frame>
  );
}
