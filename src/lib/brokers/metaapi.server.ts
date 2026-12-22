// MetaApi cloud REST API: reads and trades an MT4/MT5 account at any broker (Exness, XM, FTMO).
import { bracketPrices, lotSize, riskAmount } from "@/lib/trading-rules";

import { BrokerError, type BrokerSnapshot, type OrderRequest, type OrderResult } from "./types";

const PROVISIONING = "https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai";

interface MetaAuth {
  token: string;
  accountId: string;
  region: string;
}

const validId = (value: string) => /^[A-Za-z0-9-]{8,64}$/.test(value);
const validRegion = (value: string) => /^[a-z0-9-]{2,32}$/.test(value);

async function request<T>(url: string, token: string, init?: { method?: "GET" | "POST"; body?: unknown }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: init?.method ?? "GET",
      headers: {
        "auth-token": token,
        Accept: "application/json",
        ...(init?.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: init?.body === undefined ? null : JSON.stringify(init.body),
    });
  } catch {
    throw new BrokerError("Could not reach MetaApi. Try again in a moment.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new BrokerError("MetaApi refused this token. Check that it is complete and still valid.");
  }
  if (response.status === 404) {
    throw new BrokerError("MetaApi could not find this account, or it is not deployed and connected yet.");
  }
  if (response.status === 429) throw new BrokerError("MetaApi is rate limiting this account. Try again in a minute.");
  if (!response.ok) {
    console.error("[metaapi]", new URL(url).pathname, response.status, (await response.text()).slice(0, 300));
    throw new BrokerError("MetaApi did not accept the request.");
  }
  return (await response.json()) as T;
}

const client = (auth: MetaAuth) => {
  if (!validId(auth.accountId) || !validRegion(auth.region)) throw new BrokerError("This MetaApi account is not valid.");
  return `https://mt-client-api-v1.${auth.region}.agiliumtrade.ai/users/current/accounts/${auth.accountId}`;
};

export interface MetaAccountInfo {
  region: string;
  label: string;
  currency: string;
  isDemo: boolean;
}

/** Checks the token and account, and reads what the app stores about it. */
export async function metaLookup(token: string, accountId: string): Promise<MetaAccountInfo> {
  if (!validId(accountId)) throw new BrokerError("The Account ID does not look right. Copy it from MetaApi.");
  const account = await request<{ region?: string; name?: string; server?: string; login?: string }>(
    `${PROVISIONING}/users/current/accounts/${accountId}`,
    token,
  );
  const region = account.region ?? "new-york";
  const info = await request<{ currency?: string; type?: string; server?: string; broker?: string }>(
    `${client({ token, accountId, region })}/account-information`,
    token,
  );
  const server = info.server ?? account.server ?? "";
  return {
    region,
    label: [info.broker ?? account.name, account.login].filter(Boolean).join(" · ") || server,
    currency: info.currency ?? "USD",
    // Anything not clearly a demo account is treated as real money.
    isDemo: (info.type ?? "").includes("DEMO") || (!info.type && /demo|trial/i.test(server)),
  };
}

function utcDayRange(): [string, string] {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return [start.toISOString(), new Date(now.getTime() + 60_000).toISOString()];
}

export async function metaSnapshot(auth: MetaAuth): Promise<BrokerSnapshot> {
  const base = client(auth);
  const [start, end] = utcDayRange();
  const [info, positions, deals] = await Promise.all([
    request<{ balance?: number; equity?: number; currency?: string }>(`${base}/account-information`, auth.token),
    request<
      {
        id: string | number;
        type?: string;
        symbol?: string;
        volume?: number;
        openPrice?: number;
        currentPrice?: number;
        profit?: number;
        swap?: number;
        commission?: number;
      }[]
    >(`${base}/positions`, auth.token),
    request<{ type?: string; entryType?: string; profit?: number; swap?: number; commission?: number }[]>(
      `${base}/history-deals/time/${encodeURIComponent(start)}/${encodeURIComponent(end)}`,
      auth.token,
    ).catch(() => []),
  ]);
  const dailyPnl = deals
    .filter((deal) => deal.type === "DEAL_TYPE_BUY" || deal.type === "DEAL_TYPE_SELL")
    .filter((deal) => deal.entryType !== "DEAL_ENTRY_IN")
    .reduce((sum, deal) => sum + (deal.profit ?? 0) + (deal.swap ?? 0) + (deal.commission ?? 0), 0);
  return {
    balance: info.balance ?? 0,
    equity: info.equity ?? info.balance ?? 0,
    currency: info.currency ?? "USD",
    dailyPnl,
    positions: positions.map((position) => ({
      id: String(position.id),
      symbol: position.symbol ?? "",
      side: position.type === "POSITION_TYPE_SELL" ? "sell" : "buy",
      size: position.volume ?? 0,
      entryPrice: position.openPrice ?? null,
      currentPrice: position.currentPrice ?? null,
      profit: (position.profit ?? 0) + (position.swap ?? 0) + (position.commission ?? 0),
    })),
  };
}

/** Brokers add suffixes to symbol names (XAUUSDm, EURUSD.r): finds the broker's name for one of ours. */
async function brokerSymbol(auth: MetaAuth, code: string): Promise<string> {
  const symbols = await request<string[]>(`${client(auth)}/symbols`, auth.token);
  const matches = symbols.filter((name) => name.toUpperCase().startsWith(code)).sort((a, b) => a.length - b.length);
  const found = symbols.includes(code) ? code : matches[0];
  if (!found) throw new BrokerError(`This broker does not offer ${code}.`);
  return found;
}

const OK_CODES = new Set(["TRADE_RETCODE_DONE", "TRADE_RETCODE_PLACED", "TRADE_RETCODE_DONE_PARTIAL", "ERR_NO_ERROR"]);

export async function metaPlaceOrder(auth: MetaAuth, order: OrderRequest): Promise<OrderResult> {
  const base = client(auth);
  const symbol = await brokerSymbol(auth, order.symbol);
  const path = `${base}/symbols/${encodeURIComponent(symbol)}`;
  const [info, spec, price] = await Promise.all([
    request<{ balance?: number }>(`${base}/account-information`, auth.token),
    request<{ tickSize?: number; minVolume?: number; maxVolume?: number; volumeStep?: number; digits?: number }>(
      `${path}/specification`,
      auth.token,
    ),
    request<{ bid?: number; ask?: number; lossTickValue?: number }>(`${path}/current-price`, auth.token),
  ]);
  const entry = order.side === "buy" ? price.ask : price.bid;
  if (!entry || !spec.tickSize) throw new BrokerError(`No live price for ${symbol} right now. The market may be closed.`);

  const volume = lotSize({
    risk: riskAmount(info.balance ?? 0),
    stopDistance: order.stopDistance,
    tickSize: spec.tickSize,
    tickValue: price.lossTickValue ?? 0,
    minVolume: spec.minVolume ?? 0.01,
    maxVolume: spec.maxVolume ?? 100,
    volumeStep: spec.volumeStep ?? 0.01,
  });
  if (volume === null) {
    throw new BrokerError("The balance is too small for this trade at 1% risk: even the smallest lot would risk more.");
  }
  const digits = spec.digits ?? 5;
  const prices = bracketPrices(order.side, entry, order.stopDistance);
  const stopLoss = Number(prices.stopLoss.toFixed(digits));
  const takeProfit = Number(prices.takeProfit.toFixed(digits));

  const result = await request<{ stringCode?: string; message?: string; orderId?: string; positionId?: string }>(
    `${base}/trade`,
    auth.token,
    {
      method: "POST",
      body: {
        actionType: order.side === "buy" ? "ORDER_TYPE_BUY" : "ORDER_TYPE_SELL",
        symbol,
        volume,
        stopLoss,
        takeProfit,
        comment: "KingFX",
      },
    },
  );
  if (!OK_CODES.has(result.stringCode ?? "")) {
    throw new BrokerError(`The broker rejected the order${result.message ? `: ${result.message}` : "."}`);
  }
  return {
    brokerRef: result.positionId ?? result.orderId ?? "",
    size: volume,
    entryPrice: entry,
    stopLoss,
    takeProfit,
  };
}

export async function metaClosePosition(auth: MetaAuth, positionId: string): Promise<void> {
  if (!/^[0-9A-Za-z-]{1,40}$/.test(positionId)) throw new BrokerError("This position cannot be closed from here.");
  const result = await request<{ stringCode?: string; message?: string }>(`${client(auth)}/trade`, auth.token, {
    method: "POST",
    body: { actionType: "POSITION_CLOSE_ID", positionId },
  });
  if (!OK_CODES.has(result.stringCode ?? "")) {
    throw new BrokerError(`The broker did not close the position${result.message ? `: ${result.message}` : "."}`);
  }
}
