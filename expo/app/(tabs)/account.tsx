import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { AccountBadge } from "@/components/kingfx/Badge";
import { SignInCard } from "@/components/kingfx/SignInCard";
import { Signature } from "@/components/kingfx/Signature";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { disconnectBroker, selectConnection } from "@/lib/api.gen";
import { errorMessage, useKingFx } from "@/lib/kingfx";
import { signOut } from "@/lib/lovable-auth-phone";
import { useTabScreenPadding } from "@/lib/screen";

const ISSUER = (process.env.EXPO_PUBLIC_LOVABLE_AUTH_ISSUER ?? "").replace(/\/+$/, "");

function keyStatus(license: { active: boolean; lifetime: boolean; expiresAt: string | null }): string {
  if (license.active && license.lifetime) return "Active · lifetime";
  const date = license.expiresAt ? new Date(license.expiresAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
  if (license.active) return `Active until ${date}`;
  return license.expiresAt ? `Expired on ${date}` : "Not activated";
}

export default function AccountScreen() {
  const padding = useTabScreenPadding();
  const toast = useToast();
  const { session, me, meStatus, refreshMe, refreshAccount } = useKingFx();
  const [accountUrl, setAccountUrl] = useState<string | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [confirmReconnect, setConfirmReconnect] = useState(false);

  useEffect(() => {
    if (!ISSUER) return;
    fetch(`${ISSUER}/.well-known/openid-configuration`)
      .then((response) => response.json())
      .then((discovery: { account_endpoint?: unknown }) =>
        setAccountUrl(typeof discovery.account_endpoint === "string" ? discovery.account_endpoint : null),
      )
      .catch(() => setAccountUrl(null));
  }, []);

  async function use(id: string) {
    setWorking(id);
    try {
      await selectConnection({ id });
      await refreshMe();
      await refreshAccount();
    } catch (error) {
      toast.show({ message: errorMessage(error) });
    } finally {
      setWorking(null);
    }
  }

  async function remove(id: string) {
    setRemoving(null);
    setWorking(id);
    try {
      await disconnectBroker({ id });
      toast.show({ message: "Broker account removed" });
      await refreshMe();
    } catch (error) {
      toast.show({ message: errorMessage(error) });
    } finally {
      setWorking(null);
    }
  }

  // Removes every saved Deriv account with its old token, then asks for a new API token and App ID.
  async function reconnectDeriv() {
    setConfirmReconnect(false);
    setWorking("reconnect");
    try {
      for (const connection of me?.connections ?? []) {
        if (connection.provider === "deriv") await disconnectBroker({ id: connection.id });
      }
      await refreshMe();
      router.push({ pathname: "/connect", params: { reconnect: "deriv" } });
    } catch (error) {
      toast.show({ message: errorMessage(error) });
    } finally {
      setWorking(null);
    }
  }

  const signedIn = session.status === "signedIn";
  const hasDeriv = me?.connections.some((connection) => connection.provider === "deriv") === true;

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={padding}>
      <Text accessibilityRole="header" className="text-[34px] font-black leading-[41px] tracking-[2px] text-primary">
        KINGFX
      </Text>
      <Text variant="caption" className="text-[13px] tracking-[3px]">
        SMART AUTO TRADING
      </Text>

      {session.status === "loading" ? (
        <View className="mt-group h-[120px] rounded-card bg-muted" />
      ) : !signedIn ? (
        <View className="mt-group">
          <SignInCard reason="Create your KingFX account or sign in. Then activate your product key and connect your broker." />
        </View>
      ) : (
        <>
          <View className="mt-group">
            <Text variant="caption" className="text-[13px]">
              Signed in as
            </Text>
            <Text className="text-[20px] font-bold">{session.user.name ?? session.user.email ?? "Your account"}</Text>
            {session.user.name && session.user.email ? (
              <Text variant="caption" className="text-[15px]">
                {session.user.email}
              </Text>
            ) : null}
          </View>

          {meStatus === "error" ? (
            <View className="mt-group gap-item rounded-card bg-card p-inset">
              <Text className="text-[15px]">Your account details could not load.</Text>
              <Button variant="tinted" onPress={() => void refreshMe()}>
                Retry
              </Button>
            </View>
          ) : !me ? (
            <View className="mt-group h-[160px] rounded-card bg-muted" />
          ) : (
            <>
              <Text className="mt-group text-[20px] font-bold">Product key</Text>
              <View className="mt-stack flex-row items-center gap-item">
                <View className={`h-[8px] w-[8px] rounded-full ${me.license.active ? "bg-up" : "bg-sell"}`} />
                <Text className="flex-1 text-[17px]">{me.isOwner ? "Owner · no key needed" : keyStatus(me.license)}</Text>
              </View>
              {!me.isOwner ? (
                <Button variant={me.license.active ? "tinted" : "default"} className="mt-item" onPress={() => router.push("/activate")}>
                  {me.license.active ? "Enter another key" : "Enter product key"}
                </Button>
              ) : null}

              <Text className="mt-group text-[20px] font-bold">Broker accounts</Text>
              {me.connections.length === 0 ? (
                <Text variant="caption" className="mt-stack text-[15px] leading-[21px]">
                  No broker connected yet. Connect Deriv, or MetaApi for Exness, XM and FTMO.
                </Text>
              ) : (
                me.connections.map((connection, index) => (
                  <View key={connection.id} className={`py-item ${index > 0 ? "border-t-hairline border-border" : ""}`}>
                    <View className="flex-row items-center gap-item">
                      <View className="flex-1">
                        <Text className="text-[17px] font-semibold">{connection.label || connection.accountId}</Text>
                        <Text variant="caption" className="text-[13px]">
                          {connection.provider === "deriv" ? "Deriv" : connection.provider === "metaapi" ? "MetaApi" : "Broker"} ·{" "}
                          {connection.currency}
                          {connection.isActive ? " · In use" : ""}
                        </Text>
                      </View>
                      <AccountBadge demo={connection.isDemo} />
                    </View>
                    {removing === connection.id ? (
                      <View className="mt-stack flex-row gap-item">
                        <Button variant="tinted" className="flex-1" onPress={() => setRemoving(null)}>
                          Keep
                        </Button>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => void remove(connection.id)}
                          className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-destructive px-4 active:opacity-80"
                        >
                          <Text className="font-semibold text-destructive-foreground">Remove account</Text>
                        </Pressable>
                      </View>
                    ) : (
                      <View className="mt-stack flex-row gap-item">
                        {!connection.isActive ? (
                          <Button variant="tinted" className="flex-1" disabled={working !== null} onPress={() => void use(connection.id)}>
                            {working === connection.id ? "Switching…" : "Use this account"}
                          </Button>
                        ) : null}
                        <Button variant="ghost" className="flex-1" disabled={working !== null} onPress={() => setRemoving(connection.id)}>
                          Remove
                        </Button>
                      </View>
                    )}
                  </View>
                ))
              )}
              {hasDeriv && me.license.active ? (
                confirmReconnect ? (
                  <View className="mt-item gap-item rounded-card bg-card p-inset">
                    <Text className="text-[15px] leading-[21px]">
                      This clears the saved Deriv token and its accounts, then asks for a new API token and App ID.
                    </Text>
                    <View className="flex-row gap-item">
                      <Button variant="tinted" className="flex-1" onPress={() => setConfirmReconnect(false)}>
                        Cancel
                      </Button>
                      <Button className="flex-1" onPress={() => void reconnectDeriv()}>
                        Clear and reconnect
                      </Button>
                    </View>
                  </View>
                ) : (
                  <Button className="mt-item" disabled={working !== null} onPress={() => setConfirmReconnect(true)}>
                    {working === "reconnect" ? "Clearing old token…" : "Reconnect Deriv"}
                  </Button>
                )
              ) : null}
              {me.license.active ? (
                <Button variant={me.connections.length === 0 ? "default" : "tinted"} className="mt-item" onPress={() => router.push("/brokers")}>
                  Connect broker
                </Button>
              ) : (
                <Text variant="caption" className="mt-stack text-[13px]">
                  Activate your product key to connect a broker.
                </Text>
              )}

              {me.isOwner ? (
                <>
                  <Text className="mt-group text-[20px] font-bold">Owner dashboard</Text>
                  <Text variant="caption" className="mt-inline text-[13px]">
                    Only you can see this.
                  </Text>
                  <Button variant="tinted" className="mt-stack" onPress={() => router.push("/keys")}>
                    Product keys
                  </Button>
                  <Button variant="tinted" className="mt-stack" onPress={() => router.push("/users")}>
                    Members
                  </Button>
                </>
              ) : null}
            </>
          )}

          <View className="mt-group gap-stack">
            {accountUrl ? (
              <Button variant="tinted" onPress={() => void WebBrowser.openBrowserAsync(accountUrl)}>
                Manage account
              </Button>
            ) : null}
            <Button variant="ghost" onPress={() => void signOut()}>
              Sign out
            </Button>
          </View>
          <Text variant="caption" className="mt-stack text-[13px] leading-[18px]">
            Manage account is where you change your sign-in details or delete your account.
          </Text>
        </>
      )}

      <Text variant="caption" className="mt-group text-[13px] leading-[18px]">
        Trading is risky and you can lose money. Start on a demo account. KingFX never asks for your MT5 password.
      </Text>
      <Signature className="mt-group" />
    </ScrollView>
  );
}
