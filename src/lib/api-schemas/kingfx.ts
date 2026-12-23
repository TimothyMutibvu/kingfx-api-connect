import { z } from "zod/v4";

import { SYMBOL_CODES } from "@/lib/trading-rules";

export const Provider = z.enum(["deriv", "metaapi"]);
export const SideSchema = z.enum(["buy", "sell"]);
export const SymbolSchema = z.enum(SYMBOL_CODES);
const timestamp = z.iso.datetime({ offset: true });

export const Connection = z.object({
  id: z.uuid(),
  provider: z.string(),
  accountId: z.string(),
  label: z.string(),
  currency: z.string(),
  isDemo: z.boolean(),
  isActive: z.boolean(),
});

export const LicenseSchema = z.object({
  active: z.boolean(),
  lifetime: z.boolean(),
  expiresAt: timestamp.nullable(),
  /** Why the member cannot enter: none, expired, deactivated, device or blocked. Null when they can. */
  reason: z.string().nullable(),
});

export const Profile = z.object({ fullName: z.string(), email: z.string(), phone: z.string() });

export const Me = z.object({
  isOwner: z.boolean(),
  license: LicenseSchema,
  profile: Profile.nullable(),
  connections: z.array(Connection),
});

export const Position = z.object({
  id: z.string(),
  symbol: z.string(),
  side: z.string(),
  size: z.number(),
  entryPrice: z.number().nullable(),
  currentPrice: z.number().nullable(),
  profit: z.number(),
});

export const Account = z.object({
  connected: z.boolean(),
  provider: z.string().nullable(),
  isDemo: z.boolean(),
  currency: z.string(),
  balance: z.number(),
  equity: z.number(),
  dailyPnl: z.number(),
  autoTradesToday: z.number(),
  autoTradeBlock: z.string().nullable(),
  positions: z.array(Position),
});

export const Trade = z.object({
  id: z.uuid(),
  provider: z.string(),
  isDemo: z.boolean(),
  symbol: z.string(),
  side: z.string(),
  source: z.string(),
  size: z.number(),
  entryPrice: z.number().nullable(),
  stopLoss: z.number().nullable(),
  takeProfit: z.number().nullable(),
  createdAt: timestamp,
});

export const ProductKey = z.object({
  id: z.uuid(),
  code: z.string(),
  durationDays: z.number().nullable(),
  used: z.boolean(),
  expiresAt: timestamp.nullable(),
  createdAt: timestamp,
  active: z.boolean(),
  userName: z.string().nullable(),
  userEmail: z.string().nullable(),
});

export const Member = z.object({
  id: z.uuid(),
  fullName: z.string(),
  email: z.string(),
  phone: z.string(),
  keyCode: z.string().nullable(),
  expiresAt: timestamp.nullable(),
  lifetime: z.boolean(),
  /** Active, Expired, Deactivated, No key or Blocked. */
  status: z.string(),
  blocked: z.boolean(),
});
