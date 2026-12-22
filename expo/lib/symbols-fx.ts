// The symbols KingFX shows and trades. `deriv` is the code of Deriv's price feed.
export const FX_SYMBOLS = [
  { code: "XAUUSD", name: "Gold vs US Dollar", deriv: "frxXAUUSD", digits: 2 },
  { code: "EURUSD", name: "Euro vs US Dollar", deriv: "frxEURUSD", digits: 5 },
  { code: "GBPUSD", name: "British Pound vs US Dollar", deriv: "frxGBPUSD", digits: 5 },
  { code: "USDJPY", name: "US Dollar vs Japanese Yen", deriv: "frxUSDJPY", digits: 3 },
  { code: "BTCUSD", name: "Bitcoin vs US Dollar", deriv: "cryBTCUSD", digits: 2 },
] as const;

export type FxSymbol = (typeof FX_SYMBOLS)[number];
export type FxCode = FxSymbol["code"];

export const symbolByCode = (code: string): FxSymbol => FX_SYMBOLS.find((s) => s.code === code) ?? FX_SYMBOLS[0];

export function formatPrice(value: number | null | undefined, digits: number): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

export function formatMoney(value: number, currency = "USD"): string {
  const sign = value < 0 ? "-" : "";
  const amount = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency === "USD" ? `${sign}$${amount}` : `${sign}${amount} ${currency}`;
}
