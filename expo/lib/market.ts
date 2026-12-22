// Live prices from Deriv's public market data feed. It needs no account and no key.
import { useEffect, useRef, useState } from "react";

const FEED_URL = "wss://api.derivws.com/trading/v1/options/ws/public";

export type Tick = { bid: number; ask: number; quote: number; epoch: number };
export type Candle = { epoch: number; open: number; high: number; low: number; close: number };

type Message = {
  msg_type?: string;
  req_id?: number;
  error?: { message?: string; code?: string };
  echo_req?: { ticks?: string };
  tick?: { symbol?: string; bid?: number; ask?: number; quote?: number; epoch?: number; id?: string };
  subscription?: { id?: string };
  candles?: Candle[];
};

type TickListener = { onTick: (tick: Tick) => void; onClosed: () => void };

class Feed {
  private socket: WebSocket | null = null;
  private open = false;
  private nextId = 1;
  private retry = 0;
  private ping: ReturnType<typeof setInterval> | null = null;
  private pending = new Map<number, { resolve: (m: Message) => void; reject: (e: Error) => void }>();
  private queue: string[] = [];
  private listeners = new Map<string, Set<TickListener>>();
  private subscriptionIds = new Map<string, string>();

  private connect() {
    if (this.socket) return;
    const socket = new WebSocket(FEED_URL);
    this.socket = socket;
    socket.onopen = () => {
      this.open = true;
      this.retry = 0;
      for (const symbol of this.listeners.keys()) this.sendRaw({ ticks: symbol, subscribe: 1 });
      for (const text of this.queue.splice(0)) socket.send(text);
      // The feed closes a connection that stays silent for two minutes.
      this.ping = setInterval(() => this.sendRaw({ ping: 1 }), 30_000);
    };
    socket.onmessage = (event) => {
      let message: Message;
      try {
        message = JSON.parse(String(event.data)) as Message;
      } catch {
        return;
      }
      this.handle(message);
    };
    socket.onclose = () => {
      this.open = false;
      this.socket = null;
      this.subscriptionIds.clear();
      if (this.ping) clearInterval(this.ping);
      this.ping = null;
      for (const entry of this.pending.values()) entry.reject(new Error("Connection lost"));
      this.pending.clear();
      if (this.listeners.size > 0) {
        this.retry = Math.min(this.retry + 1, 6);
        setTimeout(() => this.connect(), 500 * 2 ** this.retry);
      }
    };
    socket.onerror = () => {
      // onclose follows and schedules the reconnect.
    };
  }

  private handle(message: Message) {
    if (message.req_id !== undefined) {
      const entry = this.pending.get(message.req_id);
      if (entry) {
        this.pending.delete(message.req_id);
        if (message.error) entry.reject(new Error(message.error.message ?? "Request failed"));
        else entry.resolve(message);
        return;
      }
    }
    if (message.msg_type !== "tick") return;
    if (message.error) {
      // Most often the market is closed for the weekend.
      const symbol = message.echo_req?.ticks;
      if (symbol) for (const listener of this.listeners.get(symbol) ?? []) listener.onClosed();
      return;
    }
    const tick = message.tick;
    if (!tick?.symbol || tick.quote === undefined) return;
    const id = tick.id ?? message.subscription?.id;
    if (id) this.subscriptionIds.set(tick.symbol, id);
    const value: Tick = {
      quote: tick.quote,
      bid: tick.bid ?? tick.quote,
      ask: tick.ask ?? tick.quote,
      epoch: tick.epoch ?? Math.floor(Date.now() / 1000),
    };
    for (const listener of this.listeners.get(tick.symbol) ?? []) listener.onTick(value);
  }

  private sendRaw(payload: Record<string, unknown>) {
    const text = JSON.stringify(payload);
    if (this.open && this.socket) this.socket.send(text);
    else this.queue.push(text);
  }

  request(payload: Record<string, unknown>): Promise<Message> {
    this.connect();
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error("Timed out"));
      }, 15_000);
      this.pending.set(id, {
        resolve: (message) => {
          clearTimeout(timer);
          resolve(message);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      this.sendRaw({ ...payload, req_id: id });
    });
  }

  subscribe(symbol: string, listener: TickListener): () => void {
    let set = this.listeners.get(symbol);
    if (!set) {
      set = new Set();
      this.listeners.set(symbol, set);
      if (this.open) this.sendRaw({ ticks: symbol, subscribe: 1 });
    }
    set.add(listener);
    this.connect();
    return () => {
      const current = this.listeners.get(symbol);
      if (!current) return;
      current.delete(listener);
      if (current.size > 0) return;
      this.listeners.delete(symbol);
      const id = this.subscriptionIds.get(symbol);
      this.subscriptionIds.delete(symbol);
      if (id && this.open) this.sendRaw({ forget: id });
    };
  }
}

const feed = new Feed();

export async function loadCandles(symbol: string, granularity: number, count = 120): Promise<Candle[]> {
  const message = await feed.request({ ticks_history: symbol, style: "candles", granularity, count, end: "latest" });
  return (message.candles ?? []).map((candle) => ({
    epoch: Number(candle.epoch),
    open: Number(candle.open),
    high: Number(candle.high),
    low: Number(candle.low),
    close: Number(candle.close),
  }));
}

/** Folds a new price into a candle list: updates the forming candle or starts the next one. */
export function applyTick(candles: Candle[], tick: Tick, granularity: number, keep = 160): Candle[] {
  const epoch = Math.floor(tick.epoch / granularity) * granularity;
  const last = candles[candles.length - 1];
  if (last && epoch < last.epoch) return candles;
  if (last && epoch === last.epoch) {
    const updated = {
      ...last,
      high: Math.max(last.high, tick.quote),
      low: Math.min(last.low, tick.quote),
      close: tick.quote,
    };
    return [...candles.slice(0, -1), updated];
  }
  const next = { epoch, open: tick.quote, high: tick.quote, low: tick.quote, close: tick.quote };
  return [...candles, next].slice(-keep);
}

export type Quote = { tick: Tick | null; previous: number | null; closed: boolean };

/** Live bid and ask for each symbol, by Deriv symbol code. */
export function useQuotes(symbols: readonly string[]): Record<string, Quote> {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const key = symbols.join(",");
  useEffect(() => {
    const stops = key.split(",").map((symbol) =>
      feed.subscribe(symbol, {
        onTick: (tick) =>
          setQuotes((current) => ({
            ...current,
            [symbol]: { tick, previous: current[symbol]?.tick?.quote ?? null, closed: false },
          })),
        onClosed: () =>
          setQuotes((current) => ({
            ...current,
            [symbol]: { tick: current[symbol]?.tick ?? null, previous: null, closed: true },
          })),
      }),
    );
    return () => stops.forEach((stop) => stop());
  }, [key]);
  return quotes;
}

export type CandleState = { candles: Candle[]; status: "loading" | "ready" | "error"; closed: boolean; reload: () => void };

/** Candle history for a symbol, kept current from the live price. */
export function useCandles(symbol: string, granularity: number): CandleState {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [status, setStatus] = useState<CandleState["status"]>("loading");
  const [closed, setClosed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loaded = useRef(false);

  useEffect(() => {
    let live = true;
    loaded.current = false;
    setStatus("loading");
    setCandles([]);
    setClosed(false);
    loadCandles(symbol, granularity)
      .then((history) => {
        if (!live) return;
        loaded.current = true;
        setCandles(history);
        setStatus("ready");
      })
      .catch(() => {
        if (live) setStatus("error");
      });
    const stop = feed.subscribe(symbol, {
      onTick: (tick) => {
        if (!live || !loaded.current) return;
        setClosed(false);
        setCandles((current) => applyTick(current, tick, granularity));
      },
      onClosed: () => {
        if (live) setClosed(true);
      },
    });
    return () => {
      live = false;
      stop();
    };
  }, [symbol, granularity, attempt]);

  return { candles, status, closed, reload: () => setAttempt((n) => n + 1) };
}
