// KingFX trading rules. Pure functions: the routes that place orders call them, and tests cover them.

export const RULES = {
  /** Share of the balance risked on one trade. */
  riskPercent: 1,
  /** Take profit distance as a multiple of the stop distance (TP 1:2). */
  rewardRatio: 2,
  /** Auto Trade stops for the day once the day's loss reaches this amount. */
  maxDailyLoss: 50,
  /** Auto Trade places at most this many trades per day. */
  maxAutoTradesPerDay: 2,
} as const;

export type Side = "buy" | "sell";

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Money risked on one trade: 1% of the balance. */
export function riskAmount(balance: number): number {
  return round2((balance * RULES.riskPercent) / 100);
}

/** Stop loss and take profit prices from an entry price and a stop distance, with the reward at twice the risk. */
export function bracketPrices(side: Side, entry: number, stopDistance: number) {
  const direction = side === "buy" ? 1 : -1;
  return {
    stopLoss: entry - direction * stopDistance,
    takeProfit: entry + direction * stopDistance * RULES.rewardRatio,
  };
}

/** Why Auto Trade may not place another trade today, or null when it may. */
export function autoTradeBlock(day: { autoTradesToday: number; dailyPnl: number }): string | null {
  if (day.dailyPnl <= -RULES.maxDailyLoss) {
    return `Auto Trade is paused: today's loss reached $${RULES.maxDailyLoss}.`;
  }
  if (day.autoTradesToday >= RULES.maxAutoTradesPerDay) {
    return `Auto Trade is paused: it already placed ${RULES.maxAutoTradesPerDay} trades today.`;
  }
  return null;
}

/**
 * Lot size that loses `risk` when price moves `stopDistance` against the trade, rounded down to the broker's
 * volume step. Returns null when even the smallest lot would risk more than `risk`.
 */
export function lotSize(spec: {
  risk: number;
  stopDistance: number;
  tickSize: number;
  tickValue: number;
  minVolume: number;
  maxVolume: number;
  volumeStep: number;
}): number | null {
  const { risk, stopDistance, tickSize, tickValue, minVolume, maxVolume, volumeStep } = spec;
  if (!(risk > 0 && stopDistance > 0 && tickSize > 0 && tickValue > 0 && volumeStep > 0)) return null;
  const lossPerLot = (stopDistance / tickSize) * tickValue;
  const raw = risk / lossPerLot;
  const stepped = Math.floor(raw / volumeStep + 1e-9) * volumeStep;
  if (stepped < minVolume) return null;
  const decimals = Math.max(0, Math.ceil(-Math.log10(volumeStep)));
  return Number(Math.min(stepped, maxVolume).toFixed(decimals));
}

/** The symbols the app trades, with the code each broker uses. */
export const SYMBOLS = [
  { code: "XAUUSD", name: "Gold vs US Dollar", deriv: "frxXAUUSD", digits: 2 },
  { code: "EURUSD", name: "Euro vs US Dollar", deriv: "frxEURUSD", digits: 5 },
  { code: "GBPUSD", name: "British Pound vs US Dollar", deriv: "frxGBPUSD", digits: 5 },
  { code: "USDJPY", name: "US Dollar vs Japanese Yen", deriv: "frxUSDJPY", digits: 3 },
  { code: "BTCUSD", name: "Bitcoin vs US Dollar", deriv: "cryBTCUSD", digits: 2 },
] as const;

export type SymbolCode = (typeof SYMBOLS)[number]["code"];
export const SYMBOL_CODES = SYMBOLS.map((symbol) => symbol.code) as [SymbolCode, ...SymbolCode[]];
