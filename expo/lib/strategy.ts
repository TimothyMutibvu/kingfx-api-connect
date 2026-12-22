// KingFX strategy: market structure from swing points.
// Higher highs with higher lows is an uptrend: BUY only. Lower highs with lower lows is a downtrend: SELL only.

export type Bar = { epoch: number; open: number; high: number; low: number; close: number };
export type SwingKind = "HH" | "HL" | "LH" | "LL";
export type SwingLabel = { index: number; price: number; kind: SwingKind };
export type Trend = "up" | "down" | "range";

export type Analysis = {
  trend: Trend;
  labels: SwingLabel[];
  /** The side Auto Trade may take on the last closed candle, or null. */
  signal: "buy" | "sell" | null;
  /** Price distance from the last close to the stop loss; null without enough candles. */
  stopDistance: number | null;
};

type Swing = { index: number; price: number; type: "high" | "low" };

/** Swing points: a high (low) above (below) the `wing` candles on each side of it. */
export function findSwings(bars: Bar[], wing = 2): Swing[] {
  const swings: Swing[] = [];
  for (let i = wing; i < bars.length - wing; i++) {
    const bar = bars[i]!;
    let isHigh = true;
    let isLow = true;
    for (let j = i - wing; j <= i + wing; j++) {
      if (j === i) continue;
      const other = bars[j]!;
      // Of two equal neighbours the earlier one is the swing.
      if (j < i ? other.high >= bar.high : other.high > bar.high) isHigh = false;
      if (j < i ? other.low <= bar.low : other.low < bar.low) isLow = false;
    }
    if (isHigh) swings.push({ index: i, price: bar.high, type: "high" });
    if (isLow) swings.push({ index: i, price: bar.low, type: "low" });
  }
  return swings;
}

function averageRange(bars: Bar[], length = 14): number {
  const recent = bars.slice(-length);
  if (recent.length === 0) return 0;
  return recent.reduce((sum, bar) => sum + (bar.high - bar.low), 0) / recent.length;
}

/** Reads the structure of closed candles. Pass only closed candles: the forming one is not a signal. */
export function analyze(bars: Bar[]): Analysis {
  const labels: SwingLabel[] = [];
  let lastHigh: Swing | null = null;
  let lastLow: Swing | null = null;
  let highKind: SwingKind | null = null;
  let lowKind: SwingKind | null = null;

  for (const swing of findSwings(bars)) {
    if (swing.type === "high") {
      if (lastHigh) {
        highKind = swing.price > lastHigh.price ? "HH" : "LH";
        labels.push({ index: swing.index, price: swing.price, kind: highKind });
      }
      lastHigh = swing;
    } else {
      if (lastLow) {
        lowKind = swing.price > lastLow.price ? "HL" : "LL";
        labels.push({ index: swing.index, price: swing.price, kind: lowKind });
      }
      lastLow = swing;
    }
  }

  const trend: Trend =
    highKind === "HH" && lowKind === "HL" ? "up" : highKind === "LH" && lowKind === "LL" ? "down" : "range";

  const last = bars[bars.length - 1];
  const range = averageRange(bars);
  if (!last || range <= 0) return { trend, labels, signal: null, stopDistance: null };

  // The stop sits beyond the last swing against the trade; never closer than half a typical candle.
  const fallback = range * 1.5;
  let stopDistance = fallback;
  if (trend === "up" && lastLow) stopDistance = last.close - lastLow.price;
  if (trend === "down" && lastHigh) stopDistance = lastHigh.price - last.close;
  if (stopDistance < range * 0.5) stopDistance = fallback;

  let signal: Analysis["signal"] = null;
  if (trend === "up" && last.close > last.open) signal = "buy";
  if (trend === "down" && last.close < last.open) signal = "sell";

  return { trend, labels, signal, stopDistance };
}
