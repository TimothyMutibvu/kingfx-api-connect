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
  active: boolean;
  userName: string | null;
  userEmail: string | null;
}
/** Owner only: creates a product key. durationDays null means lifetime. */
export function createKey(input: CreateKeyInput): Promise<CreateKeyOutput> {
  return api.post<CreateKeyOutput>(`/api/public/keys`, input);
}

export interface DeleteKeyInput {
  id: string;
}
export interface DeleteKeyOutput {
  ok: boolean;
}
/** Owner only: deletes a product key. A member who used it loses access. */
export function deleteKey(input: DeleteKeyInput): Promise<DeleteKeyOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteKeyOutput>(`/api/public/keys/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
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

export interface GetMeInput {
  deviceId?: string;
}
export interface GetMeOutput {
  isOwner: boolean;
  license: {
    active: boolean;
    lifetime: boolean;
    expiresAt: string | null;
    reason: string | null;
  };
  profile: {
    fullName: string;
    email: string;
    phone: string;
  } | null;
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
export function getMe(input: GetMeInput = {}): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/me` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListKeysOutput {
  keys: {
    id: string;
    code: string;
    durationDays: number | null;
    used: boolean;
    expiresAt: string | null;
    createdAt: string;
    active: boolean;
    userName: string | null;
    userEmail: string | null;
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

export interface ListUsersOutput {
  users: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    keyCode: string | null;
    expiresAt: string | null;
    lifetime: boolean;
    status: string;
    blocked: boolean;
  }[];
}
/** Owner only: every member with the key they used, its expiry and their status */
export function listUsers(): Promise<ListUsersOutput> {
  return api.get<ListUsersOutput>(`/api/public/users`);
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
  deviceId?: string;
}
export interface RedeemKeyOutput {
  active: boolean;
  lifetime: boolean;
  expiresAt: string | null;
  reason: string | null;
}
/** Activates a product key for the caller */
export function redeemKey(input: RedeemKeyInput): Promise<RedeemKeyOutput> {
  return api.post<RedeemKeyOutput>(`/api/public/license`, input);
}

export interface SaveProfileInput {
  fullName: string;
  phone: string;
  email?: string;
}
export interface SaveProfileOutput {
  fullName: string;
  email: string;
  phone: string;
}
/** Saves the caller's full name, email and phone */
export function saveProfile(input: SaveProfileInput): Promise<SaveProfileOutput> {
  return api.post<SaveProfileOutput>(`/api/public/profile`, input);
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

export interface SetKeyActiveInput {
  id: string;
  active: boolean;
}
export interface SetKeyActiveOutput {
  ok: boolean;
}
/** Owner only: switches a product key on or off. A switched-off key stops working for its member. */
export function setKeyActive(input: SetKeyActiveInput): Promise<SetKeyActiveOutput> {
  const { id, ...rest } = input;
  return api.patch<SetKeyActiveOutput>(`/api/public/keys/${encodeURIComponent(String(id))}`, rest);
}

export interface SetUserBlockedInput {
  id: string;
  blocked: boolean;
}
export interface SetUserBlockedOutput {
  ok: boolean;
}
/** Owner only: blocks a member from KingFX, or lets them back in */
export function setUserBlocked(input: SetUserBlockedInput): Promise<SetUserBlockedOutput> {
  const { id, ...rest } = input;
  return api.post<SetUserBlockedOutput>(`/api/public/users/${encodeURIComponent(String(id))}`, rest);
}
