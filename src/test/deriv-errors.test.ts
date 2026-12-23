import { describe, expect, it } from "vitest";

import { derivRestCode } from "@/lib/brokers/deriv.server";

describe("Deriv error codes shown to the user", () => {
  it("names a refused token InvalidToken", () => {
    expect(derivRestCode(401, "Invalid token format")).toBe("InvalidToken");
  });
  it("names a refused App ID InvalidAppID", () => {
    expect(derivRestCode(401, "Invalid application")).toBe("InvalidAppID");
  });
  it("uses Deriv's own code when the answer carries one", () => {
    expect(derivRestCode(400, JSON.stringify({ errors: [{ code: "AccountNotFound" }] }))).toBe("AccountNotFound");
  });
  it("falls back to AuthorizationRequired for a bare 401", () => {
    expect(derivRestCode(401, "")).toBe("AuthorizationRequired");
  });
});
