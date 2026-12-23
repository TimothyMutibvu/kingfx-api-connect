import type { Side, SymbolCode } from "@/lib/trading-rules";

/** A failure the user can act on; its message is shown in the app. */
export class BrokerError extends Error {
  /** The broker's own error code, such as InvalidToken, shown with the message. */
  readonly code: string | null;
  /** True when the broker could not be reached or refused the sign-in, rather than refusing one order. */
  readonly session: boolean;

  constructor(message: string, code: string | null = null, session = false) {
    super(message);
    this.code = code;
    this.session = session;
  }
}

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
