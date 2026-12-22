import { describe, expect, test } from "bun:test";

import { analyze, type Bar } from "./strategy";

// Builds candles from closing prices; each candle spans 1 around its move.
function bars(closes: number[]): Bar[] {
  return closes.map((close, i) => {
    const open = i === 0 ? close : closes[i - 1]!;
    return { epoch: i * 60, open, close, high: Math.max(open, close) + 0.5, low: Math.min(open, close) - 0.5 };
  });
}

const zigzagUp = [10, 12, 14, 12, 11, 13, 16, 18, 16, 15, 17, 20, 22, 21, 20, 21, 23];
const zigzagDown = zigzagUp.map((price) => 40 - price);

describe("KingFX strategy", () => {
  test("higher highs and higher lows is an uptrend: BUY only", () => {
    const result = analyze(bars(zigzagUp));
    expect(result.trend).toBe("up");
    expect(result.signal).toBe("buy");
    expect(result.labels.map((label) => label.kind)).toContain("HH");
    expect(result.labels.map((label) => label.kind)).toContain("HL");
  });

  test("an uptrend never signals a sell, even on a falling candle", () => {
    const result = analyze(bars([...zigzagUp, 22.6]));
    expect(result.trend).toBe("up");
    expect(result.signal).toBeNull();
  });

  test("lower highs and lower lows is a downtrend: SELL only", () => {
    const result = analyze(bars(zigzagDown));
    expect(result.trend).toBe("down");
    expect(result.signal).toBe("sell");
  });

  test("a higher high with a lower low is no trend: no signal", () => {
    const result = analyze(bars([10, 12, 14, 12, 11, 13, 16, 18, 16, 9, 8, 10, 11]));
    expect(result.trend).toBe("range");
    expect(result.signal).toBeNull();
  });

  test("the stop sits beyond the last swing low in an uptrend", () => {
    const result = analyze(bars(zigzagUp));
    // Last close 23, last confirmed swing low at 15 - 0.5.
    expect(result.stopDistance).toBeCloseTo(8.5, 5);
  });
});
