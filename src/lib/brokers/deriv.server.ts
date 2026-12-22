// Deriv Options API: REST for accounts and the one-time WebSocket address, WebSocket for balance and orders.
// Orders are Multiplier contracts: the stake is the most a trade can lose, and take profit is a money amount.
import { RULES, SYMBOLS, riskAmount } from "@/lib/trading-rules";

import { BrokerError, type BrokerPosition, type BrokerSnapshot, type OrderRequest, type OrderResult } from "./types";

const REST = "https://api.derivws.com/trading/v1/options";
const MULTIPLIER = 100;
const MIN_STAKE = 1;

interface DerivAuth {
  token: string;
  appId: string;
}

export interface DerivAccount {
  accountId: string;
  balance: number;
  currency: string;
  isDemo: boolean;
}

async function rest<T>(auth: DerivAuth, path: string, method: "GET" | "POST"): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${REST}${path}`, {
      method,
      headers: { Authorization: `Bearer ${auth.token}`, "Deriv-App-ID": auth.appId, Accept: "application/json" },
    });
  } catch {
    throw new BrokerError("Could not reach Deriv. Try again in a moment.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new BrokerError("Deriv refused this token or App ID. Check both, and that the token allows trading.");
  }
  if (!response.ok) {
    console.error("[deriv] rest", path, response.status, (await response.text()).slice(0, 300));
    throw new BrokerError("Deriv did not accept the request. Check the token and App ID.");
  }
  return (await response.json()) as T;
}

export async function derivListAccounts(auth: DerivAuth): Promise<DerivAccount[]> {
  const body = await rest<{
    data?: { account_id: string; balance?: number; currency?: string; status?: string; account_type?: string }[];
  }>(auth, "/accounts", "GET");
  return (body.data ?? [])
    .filter((account) => account.status !== "inactive")
    .map((account) => ({
      accountId: account.account_id,
      balance: account.balance ?? 0,
      currency: account.currency ?? "USD",
      // Anything not marked demo is treated as real money.
      isDemo: account.account_type === "demo",
    }));
}

type DerivMessage = Record<string, unknown> & { req_id?: number; error?: { message?: string; code?: string } };

/** Opens the account's WebSocket, runs `work`, and closes it. */
async function withSocket<T>(
  auth: DerivAuth,
  accountId: string,
  work: (call: (payload: Record<string, unknown>) => Promise<DerivMessage>) => Promise<T>,
): Promise<T> {
  const otp = await rest<{ data?: { url?: string } }>(auth, `/accounts/${encodeURIComponent(accountId)}/otp`, "POST");
  const url = otp.data?.url;
  if (!url) throw new BrokerError("Deriv did not open a session for this account.");

  const socket = new WebSocket(url);
  const waiting = new Map<number, { resolve: (m: DerivMessage) => void; reject: (e: Error) => void }>();
  let nextId = 1;

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new BrokerError("Deriv took too long to answer.")), 10_000);
    socket.addEventListener("open", () => {
      clearTimeout(timer);
      resolve();
    });
    socket.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new BrokerError("Could not open the Deriv session."));
    });
  });

  socket.addEventListener("message", (event) => {
    let message: DerivMessage;
    try {
      message = JSON.parse(String(event.data)) as DerivMessage;
    } catch {
      return;
    }
    const entry = message.req_id === undefined ? undefined : waiting.get(message.req_id);
    if (!entry) return;
    waiting.delete(message.req_id as number);
    if (message.error) entry.reject(new BrokerError(message.error.message ?? "Deriv refused the request."));
    else entry.resolve(message);
  });
  socket.addEventListener("close", () => {
    for (const entry of waiting.values()) entry.reject(new BrokerError("The Deriv session closed early."));
    waiting.clear();
  });

  const call = (payload: Record<string, unknown>) =>
    new Promise<DerivMessage>((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        waiting.delete(id);
        reject(new BrokerError("Deriv took too long to answer."));
      }, 12_000);
      waiting.set(id, {
        resolve: (message) => {
          clearTimeout(timer);
          resolve(message);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      socket.send(JSON.stringify({ ...payload, req_id: id }));
    });

  try {
    return await work(call);
  } finally {
    try {
      socket.close();
    } catch {
      // Already closed.
    }
  }
}

const num = (value: unknown): number | null => {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
};

const displaySymbol = (derivSymbol: string) => SYMBOLS.find((s) => s.deriv === derivSymbol)?.code ?? derivSymbol;

function startOfUtcDay(): number {
  const now = new Date();
  return Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 1000);
}

export async function derivSnapshot(auth: DerivAuth, accountId: string): Promise<BrokerSnapshot> {
  return withSocket(auth, accountId, async (call) => {
    const [balanceMessage, portfolioMessage, profitMessage] = await Promise.all([
      call({ balance: 1 }),
      call({ portfolio: 1 }),
      call({ profit_table: 1, date_from: String(startOfUtcDay()), limit: 100 }),
    ]);
    const balanceBody = balanceMessage["balance"] as { balance?: number; currency?: string } | undefined;
    const contracts =
      (portfolioMessage["portfolio"] as { contracts?: { contract_id: number }[] } | undefined)?.contracts ?? [];

    const positions: BrokerPosition[] = [];
    let openValue = 0;
    for (const contract of contracts.slice(0, 20)) {
      const detail = (await call({ proposal_open_contract: 1, contract_id: contract.contract_id }))[
        "proposal_open_contract"
      ] as Record<string, unknown> | undefined;
      if (!detail) continue;
      const type = String(detail["contract_type"] ?? "");
      openValue += num(detail["bid_price"]) ?? 0;
      positions.push({
        id: String(contract.contract_id),
        symbol: displaySymbol(String(detail["underlying_symbol"] ?? "")),
        side: type === "MULTDOWN" || type === "PUT" ? "sell" : "buy",
        size: num(detail["buy_price"]) ?? 0,
        entryPrice: num(detail["entry_spot"]),
        currentPrice: num(detail["current_spot"]),
        profit: num(detail["profit"]) ?? 0,
      });
    }

    const transactions =
      (profitMessage["profit_table"] as { transactions?: { buy_price?: number; sell_price?: number }[] } | undefined)
        ?.transactions ?? [];
    const dailyPnl = transactions.reduce((sum, t) => sum + ((t.sell_price ?? 0) - (t.buy_price ?? 0)), 0);
    const balance = balanceBody?.balance ?? 0;
    return { balance, equity: balance + openValue, currency: balanceBody?.currency ?? "USD", positions, dailyPnl };
  });
}

export async function derivPlaceOrder(auth: DerivAuth, accountId: string, order: OrderRequest): Promise<OrderResult> {
  const symbol = SYMBOLS.find((s) => s.code === order.symbol);
  if (!symbol) throw new BrokerError("This symbol is not available on Deriv.");
  return withSocket(auth, accountId, async (call) => {
    const balanceBody = (await call({ balance: 1 }))["balance"] as { balance?: number; currency?: string } | undefined;
    const balance = balanceBody?.balance ?? 0;
    // The stake is the most a Multiplier trade can lose, so it is the 1% risk.
    const stake = Math.max(MIN_STAKE, riskAmount(balance));
    if (stake > balance) throw new BrokerError("The balance is too low to open a trade.");
    const takeProfit = Math.round(stake * RULES.rewardRatio * 100) / 100;
    const bought = (
      await call({
        buy: "1",
        price: stake,
        parameters: {
          amount: stake,
          basis: "stake",
          contract_type: order.side === "buy" ? "MULTUP" : "MULTDOWN",
          currency: balanceBody?.currency ?? "USD",
          multiplier: MULTIPLIER,
          underlying_symbol: symbol.deriv,
          limit_order: { take_profit: takeProfit },
        },
      })
    )["buy"] as { contract_id?: number; buy_price?: number } | undefined;
    if (!bought?.contract_id) throw new BrokerError("Deriv did not confirm the order.");
    return {
      brokerRef: String(bought.contract_id),
      size: bought.buy_price ?? stake,
      entryPrice: null,
      stopLoss: null,
      takeProfit: null,
    };
  });
}

export async function derivClosePosition(auth: DerivAuth, accountId: string, positionId: string): Promise<void> {
  const contractId = Number(positionId);
  if (!Number.isSafeInteger(contractId)) throw new BrokerError("This position cannot be closed from here.");
  await withSocket(auth, accountId, (call) => call({ sell: contractId, price: 0 }));
}
