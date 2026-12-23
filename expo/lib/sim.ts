// Demo Simulation: a practice trade kept on this phone when Deriv cannot be reached. No order reaches any broker.
// It follows the same shape as a real KingFX Deriv trade: the stake is the most it can lose, take profit is twice the stake.

export const SIM_MULTIPLIER = 100;
export const SIM_REWARD_RATIO = 2;
export const SIM_RISK_PERCENT = 1;
/** Practice balance used for the 1% stake when the real balance could not be read. */
export const SIM_FALLBACK_BALANCE = 10_000;
export const SIM_MESSAGE = "Demo Simulation - Deriv not connected, trade simulated";

export type SimTrade = {
  id: string;
  symbol: string;
  side: "buy" | "sell";
  stake: number;
  entry: number;
  openedAt: number;
};

/** 1% of the balance, at least 1. */
export function simStake(balance: number | null): number {
  const base = balance !== null && balance > 0 ? balance : SIM_FALLBACK_BALANCE;
  return Math.max(1, Math.round(base * SIM_RISK_PERCENT) / 100);
}

/** Simulated profit at `price`, never below the stake lost or above the take profit. */
export function simProfit(trade: SimTrade, price: number): number {
  if (!(trade.entry > 0) || !Number.isFinite(price)) return 0;
  const direction = trade.side === "buy" ? 1 : -1;
  const raw = trade.stake * SIM_MULTIPLIER * ((price - trade.entry) / trade.entry) * direction;
  const capped = Math.min(trade.stake * SIM_REWARD_RATIO, Math.max(-trade.stake, raw));
  return Math.round(capped * 100) / 100;
}

/** Why a simulated trade ends at `price`: take profit reached, the stake lost, or still open. */
export function simOutcome(trade: SimTrade, price: number): "take-profit" | "stopped" | null {
  const profit = simProfit(trade, price);
  if (profit >= trade.stake * SIM_REWARD_RATIO) return "take-profit";
  if (profit <= -trade.stake) return "stopped";
  return null;
}
