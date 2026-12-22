// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface ClosePositionInput {
  id: string;
}
export interface ClosePositionOutput {
  ok: boolean;
}
/** Closes an open position on the account in use at the market price */
export function closePosition(input: ClosePositionInput): Promise<ClosePositionOutput> {
  const { id, ...rest } = input;
  return api.delete<ClosePositionOutput>(`/api/public/positions/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ConnectBrokerInput {
  provider: "deriv" | "metaapi";
  token: string;
  accountId?: string;
  appId?: string;
}
export interface ConnectBrokerOutput {
  connections: {
    id: string;
    provider: string;
    accountId: string;
    label: string;
    currency: string;
    isDemo: boolean;
    isActive: boolean;
  }[];
}
/** Checks a broker token with the broker and stores the connection, encrypted */
export function connectBroker(input: ConnectBrokerInput): Promise<ConnectBrokerOutput> {
  return api.post<ConnectBrokerOutput>(`/api/public/connections`, input);
}

export interface CreateKeyInput {
  durationDays: number | null;
}
export interface CreateKeyOutput {
  id: string;
  code: string;
  durationDays: number | null;
  used: boolean;
  expiresAt: string | null;
  createdAt: string;
}
/** Owner only: creates a product key. durationDays null means lifetime. */
export function createKey(input: CreateKeyInput): Promise<CreateKeyOutput> {
  return api.post<CreateKeyOutput>(`/api/public/keys`, input);
}

export interface DisconnectBrokerInput {
  id: string;
}
export interface DisconnectBrokerOutput {
  ok: boolean;
}
/** Removes one of the caller's connections and its stored token */
export function disconnectBroker(input: DisconnectBrokerInput): Promise<DisconnectBrokerOutput> {
  const { id, ...rest } = input;
  return api.delete<DisconnectBrokerOutput>(`/api/public/connections/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetAccountOutput {
  connected: boolean;
  provider: string | null;
  isDemo: boolean;
  currency: string;
  balance: number;
  equity: number;
  dailyPnl: number;
  autoTradesToday: number;
  autoTradeBlock: string | null;
  positions: {
    id: string;
    symbol: string;
    side: string;
    size: number;
    entryPrice: number | null;
    currentPrice: number | null;
    profit: number;
  }[];
}
/** Live balance, equity and open positions of the account in use, read from the broker */
export function getAccount(): Promise<GetAccountOutput> {
  return api.get<GetAccountOutput>(`/api/public/account`);
}

export interface GetMeOutput {
  isOwner: boolean;
  license: {
    active: boolean;
    lifetime: boolean;
    expiresAt: string | null;
  };
  connections: {
    id: string;
    provider: string;
    accountId: string;
    label: string;
    currency: string;
    isDemo: boolean;
    isActive: boolean;
  }[];
}
/** The caller's product key status, owner flag and broker connections */
export function getMe(): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/me`);
}

export interface ListKeysOutput {
  keys: {
    id: string;
    code: string;
    durationDays: number | null;
    used: boolean;
    expiresAt: string | null;
    createdAt: string;
  }[];
}
/** Owner only: the newest product keys */
export function listKeys(): Promise<ListKeysOutput> {
  return api.get<ListKeysOutput>(`/api/public/keys`);
}

export interface ListTradesOutput {
  trades: {
    id: string;
    provider: string;
    isDemo: boolean;
    symbol: string;
    side: string;
    source: string;
    size: number;
    entryPrice: number | null;
    stopLoss: number | null;
    takeProfit: number | null;
    createdAt: string;
  }[];
}
/** The caller's newest orders placed from the app */
export function listTrades(): Promise<ListTradesOutput> {
  return api.get<ListTradesOutput>(`/api/public/orders`);
}

export interface PlaceOrderInput {
  symbol: "XAUUSD" | "EURUSD" | "GBPUSD" | "USDJPY" | "BTCUSD";
  side: "buy" | "sell";
  source: "manual" | "auto";
  stopDistance: number;
  confirmReal?: boolean;
}
export interface PlaceOrderOutput {
  id: string;
  provider: string;
  isDemo: boolean;
  symbol: string;
  side: string;
  source: string;
  size: number;
  entryPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  createdAt: string;
}
/** Places a market order on the account in use, sized at 1% risk with take profit at 1:2 */
export function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderOutput> {
  return api.post<PlaceOrderOutput>(`/api/public/orders`, input);
}

export interface RedeemKeyInput {
  code: string;
}
export interface RedeemKeyOutput {
  active: boolean;
  lifetime: boolean;
  expiresAt: string | null;
}
/** Activates a product key for the caller */
export function redeemKey(input: RedeemKeyInput): Promise<RedeemKeyOutput> {
  return api.post<RedeemKeyOutput>(`/api/public/license`, input);
}

export interface SelectConnectionInput {
  id: string;
}
export interface SelectConnectionOutput {
  ok: boolean;
}
/** Makes one of the caller's connections the account in use */
export function selectConnection(input: SelectConnectionInput): Promise<SelectConnectionOutput> {
  const { id, ...rest } = input;
  return api.post<SelectConnectionOutput>(`/api/public/connections/${encodeURIComponent(String(id))}`, rest);
}
