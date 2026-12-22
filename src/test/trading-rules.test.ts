import { describe, expect, it } from "vitest";

import { autoTradeBlock, bracketPrices, lotSize, riskAmount } from "@/lib/trading-rules";

describe("KingFX trading rules", () => {
  it("risks 1% of the balance per trade", () => {
    expect(riskAmount(3063)).toBe(30.63);
  });

  it("sets take profit at twice the stop distance (TP 1:2)", () => {
    expect(bracketPrices("buy", 3600, 5)).toEqual({ stopLoss: 3595, takeProfit: 3610 });
    expect(bracketPrices("sell", 3600, 5)).toEqual({ stopLoss: 3605, takeProfit: 3590 });
  });

  it("pauses Auto Trade once the day's loss reaches $50", () => {
    expect(autoTradeBlock({ autoTradesToday: 0, dailyPnl: -49.99 })).toBeNull();
    expect(autoTradeBlock({ autoTradesToday: 0, dailyPnl: -50 })).toMatch(/\$50/);
  });

  it("pauses Auto Trade after 2 trades in a day", () => {
    expect(autoTradeBlock({ autoTradesToday: 1, dailyPnl: 0 })).toBeNull();
    expect(autoTradeBlock({ autoTradesToday: 2, dailyPnl: 0 })).toMatch(/2 trades/);
  });

  it("sizes the lot so the stop loses the risk amount, rounded down to the step", () => {
    // Gold: $1 per 0.01 move per lot. Risk $30.63 over a $5 stop = 0.06126 lots, stepped down to 0.06.
    const spec = { tickSize: 0.01, tickValue: 1, minVolume: 0.01, maxVolume: 100, volumeStep: 0.01 };
    expect(lotSize({ risk: 30.63, stopDistance: 5, ...spec })).toBe(0.06);
    expect(lotSize({ risk: 2, stopDistance: 5, ...spec })).toBeNull();
  });
});
