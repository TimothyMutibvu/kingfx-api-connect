import type { Side, SymbolCode } from "@/lib/trading-rules";

/** A failure the user can act on; its message is shown in the app. */
export class BrokerError extends Error {}

export interface BrokerPosition {
  id: string;
  symbol: string;
  side: Side;
  size: number;
  entryPrice: number | null;
  currentPrice: number | null;
  profit: number;
}

export interface BrokerSnapshot {
  balance: number;
  equity: number;
  currency: string;
  positions: BrokerPosition[];
  /** Closed profit and loss since midnight UTC. */
  dailyPnl: number;
}

export interface OrderRequest {
  symbol: SymbolCode;
  side: Side;
  /** Price distance from entry to the stop loss. */
  stopDistance: number;
}

export interface OrderResult {
  brokerRef: string;
  size: number;
  entryPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
}

export interface StoredConnection {
  provider: string;
  accountId: string;
  appId: string | null;
  region: string | null;
  isDemo: boolean;
  token: string;
}
