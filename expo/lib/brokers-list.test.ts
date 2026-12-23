import { expect, test } from "bun:test";

import { BROKERS, findBrokers } from "./brokers-list";

test("typing a broker name filters the list", () => {
  expect(findBrokers("exness").map((b) => b.server)).toEqual(["Exness-MT5Real"]);
  expect(findBrokers("Deriv").length).toBe(4);
  expect(findBrokers("XM")[0]?.company).toBe("XM Global Limited");
  expect(findBrokers("").length).toBe(BROKERS.length);
  expect(findBrokers("nobody")).toEqual([]);
});
