import { describe, expect, test } from "bun:test";

import { type SimTrade, simOutcome, simProfit, simStake } from "./sim";

const buy: SimTrade = { id: "a", symbol: "XAUUSD", side: "buy", stake: 100, entry: 2000, openedAt: 0 };
const sell: SimTrade = { ...buy, id: "b", side: "sell" };

describe("Demo Simulation", () => {
  test("the stake is 1% of the balance", () => {
    expect(simStake(7182.68)).toBe(71.83);
    expect(simStake(null)).toBe(100);
  });
  test("a buy gains when price rises and a sell gains when it falls", () => {
    expect(simProfit(buy, 2010)).toBe(50);
    expect(simProfit(sell, 2010)).toBe(-50);
    expect(simProfit(sell, 1990)).toBe(50);
  });
  test("it closes at take profit of twice the stake", () => {
    expect(simProfit(buy, 2100)).toBe(200);
    expect(simOutcome(buy, 2040)).toBe("take-profit");
  });
  test("it never loses more than the stake", () => {
    expect(simProfit(buy, 1000)).toBe(-100);
    expect(simOutcome(buy, 1980)).toBe("stopped");
    expect(simOutcome(buy, 2005)).toBeNull();
  });
});
