import { describe, expect, it } from "vitest";

import { licenseFrom } from "@/lib/license";

const now = Date.parse("2026-12-23T00:00:00Z");
const future = "2027-01-23T00:00:00.000Z";
const past = "2026-11-23T00:00:00.000Z";
const base = { owner: false, blocked: false, now };

describe("who may enter KingFX", () => {
  it("lets the owner in without a key", () => {
    expect(licenseFrom({ ...base, owner: true, keys: [] }).active).toBe(true);
  });
  it("refuses a member with no key", () => {
    expect(licenseFrom({ ...base, keys: [] })).toMatchObject({ active: false, reason: "none" });
  });
  it("refuses an expired key", () => {
    expect(licenseFrom({ ...base, keys: [{ expiresAt: past, isActive: true, deviceId: null }] })).toMatchObject({ active: false, reason: "expired" });
  });
  it("refuses a key the owner deactivated", () => {
    expect(licenseFrom({ ...base, keys: [{ expiresAt: null, isActive: false, deviceId: null }] })).toMatchObject({ active: false, reason: "deactivated" });
  });
  it("allows a key only on the one device it was activated on", () => {
    const keys = [{ expiresAt: future, isActive: true, deviceId: "phone-a" }];
    expect(licenseFrom({ ...base, keys, deviceId: "phone-a" }).active).toBe(true);
    expect(licenseFrom({ ...base, keys, deviceId: "phone-b" })).toMatchObject({ active: false, reason: "device" });
  });
  it("refuses a blocked member even with a lifetime key", () => {
    expect(licenseFrom({ ...base, blocked: true, keys: [{ expiresAt: null, isActive: true, deviceId: null }] })).toMatchObject({ active: false, reason: "blocked" });
  });
});
