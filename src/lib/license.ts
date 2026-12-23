// Decides whether a member may use KingFX, from their product keys. Pure, so the rules are tested.

export type LicenseReason = "none" | "expired" | "deactivated" | "device" | "blocked";

export interface KeyRow {
  expiresAt: string | null;
  isActive: boolean;
  /** The device the key was activated on; null for keys activated before devices were recorded. */
  deviceId: string | null;
}

export interface License {
  active: boolean;
  lifetime: boolean;
  expiresAt: string | null;
  /** Why the member cannot enter, or null when they can. */
  reason: LicenseReason | null;
}

export function licenseFrom(input: {
  keys: KeyRow[];
  owner: boolean;
  blocked: boolean;
  /** The calling device; when not given, the one-device rule is not checked. */
  deviceId?: string | undefined;
  now: number;
}): License {
  // The owner needs no key.
  if (input.owner) return { active: true, lifetime: true, expiresAt: null, reason: null };
  if (input.blocked) return { active: false, lifetime: false, expiresAt: null, reason: "blocked" };
  if (input.keys.length === 0) return { active: false, lifetime: false, expiresAt: null, reason: "none" };

  const unexpired = (key: KeyRow) => key.expiresAt === null || new Date(key.expiresAt).getTime() > input.now;
  // One device per key: a key works only on the device it was activated on.
  const onDevice = (key: KeyRow) => input.deviceId === undefined || key.deviceId === null || key.deviceId === input.deviceId;
  const latest = (keys: KeyRow[]) =>
    keys.reduce<string | null>((best, key) => (key.expiresAt !== null && (best === null || key.expiresAt > best) ? key.expiresAt : best), null);

  const usable = input.keys.filter((key) => key.isActive && unexpired(key) && onDevice(key));
  if (usable.length > 0) {
    const lifetime = usable.some((key) => key.expiresAt === null);
    return { active: true, lifetime, expiresAt: lifetime ? null : latest(usable), reason: null };
  }
  const live = input.keys.filter((key) => key.isActive && unexpired(key));
  const reason: LicenseReason = live.length > 0 ? "device" : input.keys.some(unexpired) ? "deactivated" : "expired";
  return { active: false, lifetime: false, expiresAt: latest(input.keys), reason };
}
