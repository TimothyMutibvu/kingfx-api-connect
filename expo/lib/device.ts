// A random ID made once per install. A product key works only on the device it was activated on.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

const KEY = "kingfx.device-id";
let pending: Promise<string> | null = null;

export function getDeviceId(): Promise<string> {
  pending ??= (async () => {
    const stored = await AsyncStorage.getItem(KEY).catch(() => null);
    if (stored && stored.length >= 8) return stored;
    const created = Crypto.randomUUID();
    await AsyncStorage.setItem(KEY, created).catch(() => undefined);
    return created;
  })();
  return pending;
}
