// App state shared by every screen: who is signed in, their key and broker, the live account, and Auto Trade.
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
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
import { useCandles } from "@/lib/market";
import { analyze } from "@/lib/strategy";
import { type FxCode, symbolByCode } from "@/lib/symbols-fx";

export type Me = GetMeOutput;
export type Account = GetAccountOutput;
export type Side = "buy" | "sell";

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
  order: (input: { symbol: FxCode; side: Side; stopDistance: number; confirmReal: boolean }) => Promise<PlaceOrderOutput>;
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
      setMe(await getMe());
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
      setAccountError(errorMessage(error));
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

  const order = useCallback<KingFx["order"]>(
    async (input) => {
      const trade = await placeOrder({ ...input, source: "manual" });
      void refreshAccount();
      return trade;
    },
    [refreshAccount],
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
        const message = errorMessage(error);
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
      auto,
      setAuto,
    }),
    [session, me, meStatus, account, accountError, symbol, refreshMe, refreshAccount, order, auto, setAuto],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}
