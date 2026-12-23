// App state shared by every screen: who is signed in, their key and broker, the live account, and Auto Trade.
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";

import {
  ApiError,
  type GetAccountOutput,
  type GetMeOutput,
  getAccount,
  getMe,
  type PlaceOrderOutput,
  placeOrder,
} from "@/lib/api.gen";
import { BackendUnavailableError, UpdateRequiredError } from "@/lib/lovable-api";
import { type LovableSession, useLovableSession } from "@/lib/lovable-auth-phone";
import { getDeviceId } from "@/lib/device";
import { useCandles, useQuotes } from "@/lib/market";
import { type SimTrade, simOutcome, simStake } from "@/lib/sim";
import { analyze } from "@/lib/strategy";
import { type FxCode, symbolByCode } from "@/lib/symbols-fx";

export type Me = GetMeOutput;
export type Account = GetAccountOutput;
export type Side = "buy" | "sell";

/** The status the server answers when the broker could not be reached or refused the sign-in. */
const BROKER_SESSION_STATUS = 424;

export type ErrorInfo = {
  /** The broker's own code, such as InvalidToken. */
  code: string | null;
  message: string;
  /** True when the broker session itself failed, so the trade never reached the broker. */
  brokerDown: boolean;
};

/** A failed call split into the broker's error code and a message the person can act on. */
export function errorInfo(error: unknown): ErrorInfo {
  const text = errorMessage(error);
  const match = /^\[([A-Za-z0-9_.-]+)\]\s*(.*)$/s.exec(text);
  return {
    code: match?.[1] ?? null,
    message: match?.[2] || text,
    brokerDown: error instanceof ApiError && error.status === BROKER_SESSION_STATUS,
  };
}

/** A short message for a failed call, in words the person can act on. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const body = error.body as { error?: unknown } | null;
    if (body && typeof body.error === "string" && error.status < 500) return body.error;
    if (error.status === 401) return "Sign in again to continue.";
    return "The server could not complete this. Try again.";
  }
  if (error instanceof BackendUnavailableError) return "The app's server is not reachable from this preview.";
  if (error instanceof UpdateRequiredError) return "Update the app to continue.";
  return "Could not connect. Check your internet and try again.";
}

type AutoState = { on: boolean; symbol: FxCode; note: string | null };

type KingFx = {
  session: LovableSession;
  me: Me | null;
  meStatus: "idle" | "loading" | "ready" | "error";
  account: Account | null;
  accountError: string | null;
  symbol: FxCode;
  setSymbol: (code: FxCode) => void;
  refreshMe: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  /** Places the order; when Deriv's session fails it opens a Demo Simulation trade instead and says why. */
  order: (input: {
    symbol: FxCode;
    side: Side;
    stopDistance: number;
    confirmReal: boolean;
    price: number | null;
  }) => Promise<{ simulated: false; trade: PlaceOrderOutput } | { simulated: true; trade: SimTrade; failure: ErrorInfo }>;
  /** Demo Simulation trades kept on this phone. */
  sims: SimTrade[];
  /** Latest price per symbol code for the simulated trades. */
  simPrices: Record<string, number>;
  closeSim: (id: string) => void;
  auto: AutoState;
  setAuto: (on: boolean) => void;
};

const Context = createContext<KingFx | null>(null);

export function useKingFx(): KingFx {
  const value = useContext(Context);
  if (!value) throw new Error("useKingFx must be used inside KingFxProvider");
  return value;
}

const ACCOUNT_POLL_MS = 8000;
const AUTO_TIMEFRAME = 60;

export function KingFxProvider({ children }: { children: ReactNode }) {
  const session = useLovableSession();
  const signedIn = session.status === "signedIn";
  const userId = signedIn ? session.user.id : null;

  const [me, setMe] = useState<Me | null>(null);
  const [meStatus, setMeStatus] = useState<KingFx["meStatus"]>("idle");
  const [account, setAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [symbol, setSymbol] = useState<FxCode>("XAUUSD");
  const [auto, setAutoState] = useState<AutoState>({ on: false, symbol: "XAUUSD", note: null });

  const refreshMe = useCallback(async () => {
    if (!userId) return;
    setMeStatus((status) => (status === "ready" ? status : "loading"));
    try {
      setMe(await getMe({ deviceId: await getDeviceId() }));
      setMeStatus("ready");
    } catch {
      setMeStatus("error");
    }
  }, [userId]);

  const hasConnection = (me?.connections.length ?? 0) > 0;

  const refreshAccount = useCallback(async () => {
    if (!userId || !hasConnection) return;
    try {
      setAccount(await getAccount());
      setAccountError(null);
    } catch (error) {
      const failure = errorInfo(error);
      if (failure.code) console.error("[KingFX] account read failed", failure.code, failure.message);
      setAccountError(failure.code ? `${failure.message} (${failure.code})` : failure.message);
    }
  }, [userId, hasConnection]);

  useEffect(() => {
    if (!userId) {
      setMe(null);
      setAccount(null);
      setMeStatus("idle");
      setAccountError(null);
      setAutoState((current) => ({ ...current, on: false, note: null }));
      return;
    }
    void refreshMe();
  }, [userId, refreshMe]);

  // The live account is read from the broker while the app is on screen.
  useEffect(() => {
    if (!userId || !hasConnection) {
      setAccount(null);
      return;
    }
    void refreshAccount();
    let timer: ReturnType<typeof setInterval> | null = setInterval(() => void refreshAccount(), ACCOUNT_POLL_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && !timer) {
        void refreshAccount();
        timer = setInterval(() => void refreshAccount(), ACCOUNT_POLL_MS);
      } else if (state !== "active" && timer) {
        clearInterval(timer);
        timer = null;
      }
    });
    return () => {
      if (timer) clearInterval(timer);
      subscription.remove();
    };
  }, [userId, hasConnection, refreshAccount]);

  // Demo Simulation trades live on this phone only, kept per signed-in person.
  const [sims, setSims] = useState<SimTrade[]>([]);
  const simsKey = userId ? `kingfx.sims.${userId}` : null;
  useEffect(() => {
    setSims([]);
    if (!simsKey) return;
    let stale = false;
    AsyncStorage.getItem(simsKey)
      .then((stored) => {
        if (stale || !stored) return;
        const parsed: unknown = JSON.parse(stored);
        if (Array.isArray(parsed)) setSims(parsed as SimTrade[]);
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [simsKey]);

  const saveSims = useCallback(
    (update: (current: SimTrade[]) => SimTrade[]) => {
      setSims((current) => {
        const next = update(current);
        if (simsKey) void AsyncStorage.setItem(simsKey, JSON.stringify(next)).catch(() => undefined);
        return next;
      });
    },
    [simsKey],
  );
  const closeSim = useCallback((id: string) => saveSims((current) => current.filter((trade) => trade.id !== id)), [saveSims]);

  const simSymbols = useMemo(() => [...new Set(sims.map((trade) => symbolByCode(trade.symbol).deriv))], [sims]);
  const simQuotes = useQuotes(simSymbols);
  const simPrices = useMemo(() => {
    const prices: Record<string, number> = {};
    for (const trade of sims) {
      const tick = simQuotes[symbolByCode(trade.symbol).deriv]?.tick;
      // A buy is valued at the bid and a sell at the ask, like a real position.
      if (tick) prices[trade.symbol] = trade.side === "buy" ? tick.bid : tick.ask;
    }
    return prices;
  }, [sims, simQuotes]);

  // A simulated trade ends by itself at take profit or when its stake is lost.
  useEffect(() => {
    const ended = sims.filter((trade) => {
      const price = simPrices[trade.symbol];
      return price !== undefined && simOutcome(trade, price) !== null;
    });
    if (ended.length === 0) return;
    const ids = new Set(ended.map((trade) => trade.id));
    saveSims((current) => current.filter((trade) => !ids.has(trade.id)));
  }, [sims, simPrices, saveSims]);

  const balanceRef = useRef<number | null>(null);
  balanceRef.current = account?.connected ? account.balance : null;

  const order = useCallback<KingFx["order"]>(
    async ({ price, ...input }) => {
      try {
        const trade = await placeOrder({ ...input, source: "manual" });
        void refreshAccount();
        return { simulated: false, trade };
      } catch (error) {
        const failure = errorInfo(error);
        console.error("[KingFX] order failed", failure.code ?? "no code", failure.message);
        // Only a failed Deriv session is simulated; a refused order or a risk limit stays an error.
        if (!failure.brokerDown || price === null) throw error;
        const trade: SimTrade = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          symbol: input.symbol,
          side: input.side,
          stake: simStake(balanceRef.current),
          entry: price,
          openedAt: Date.now(),
        };
        saveSims((current) => [trade, ...current].slice(0, 20));
        return { simulated: true, trade, failure };
      }
    },
    [refreshAccount, saveSims],
  );

  const isReal = account?.connected === true && !account.isDemo;

  const setAuto = useCallback(
    (on: boolean) => setAutoState({ on, symbol, note: on ? "Waiting for the next closed candle." : null }),
    [symbol],
  );

  // Auto Trade: on each newly closed one-minute candle, trade with the trend. It runs while the app is open.
  const autoFeed = useCandles(symbolByCode(auto.symbol).deriv, AUTO_TIMEFRAME);
  const lastHandled = useRef<number | null>(null);
  const busy = useRef(false);
  const closedCount = autoFeed.candles.length - 1;
  const lastClosedEpoch = closedCount > 0 ? autoFeed.candles[closedCount - 1]!.epoch : null;

  useEffect(() => {
    if (!auto.on) {
      lastHandled.current = null;
      return;
    }
    if (lastClosedEpoch === null || busy.current) return;
    if (lastHandled.current === null) {
      // Start from the next candle that closes after Auto Trade was switched on.
      lastHandled.current = lastClosedEpoch;
      return;
    }
    if (lastHandled.current === lastClosedEpoch) return;
    lastHandled.current = lastClosedEpoch;

    const closed = autoFeed.candles.slice(0, -1);
    const reading = analyze(closed);
    if (!reading.signal || reading.stopDistance === null) {
      setAutoState((current) => ({
        ...current,
        note: reading.trend === "range" ? "No clear trend. Waiting." : "Trend found. Waiting for a candle with it.",
      }));
      return;
    }
    busy.current = true;
    const side = reading.signal;
    placeOrder({ symbol: auto.symbol, side, stopDistance: reading.stopDistance, source: "auto", confirmReal: isReal })
      .then(() => {
        setAutoState((current) => ({ ...current, note: `Opened a ${side.toUpperCase()} on ${current.symbol}.` }));
        void refreshAccount();
      })
      .catch((error: unknown) => {
        const failure = errorInfo(error);
        console.error("[KingFX] Auto Trade order failed", failure.code ?? "no code", failure.message);
        const message = failure.code ? `${failure.message} (${failure.code})` : failure.message;
        // A daily limit or a refused order stops Auto Trade; an open position only waits.
        const waits = error instanceof ApiError && error.status === 409 && message.includes("open position");
        setAutoState((current) => ({ ...current, on: waits ? current.on : false, note: message }));
      })
      .finally(() => {
        busy.current = false;
      });
  }, [auto.on, auto.symbol, lastClosedEpoch, autoFeed.candles, isReal, refreshAccount]);

  const value = useMemo<KingFx>(
    () => ({
      session,
      me,
      meStatus,
      account,
      accountError,
      symbol,
      setSymbol,
      refreshMe,
      refreshAccount,
      order,
      sims,
      simPrices,
      closeSim,
      auto,
      setAuto,
    }),
    [session, me, meStatus, account, accountError, symbol, refreshMe, refreshAccount, order, sims, simPrices, closeSim, auto, setAuto],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}
