// Brokers shown on the Brokers screen. `via` says how KingFX connects: Deriv's own API token, or MetaApi for MT4/MT5 brokers.
export type BrokerEntry = { company: string; server: string; via: "deriv" | "metaapi" };

export const BROKERS: readonly BrokerEntry[] = [
  { company: "MetaQuotes Ltd.", server: "MetaQuotes-Demo", via: "metaapi" },
  { company: "Deriv.com Limited", server: "Deriv-Demo", via: "deriv" },
  { company: "Deriv (SVG) LLC", server: "DerivSVG-Server", via: "deriv" },
  { company: "Deriv (BVI) Ltd", server: "DerivBVI-Server", via: "deriv" },
  { company: "Deriv (V) Ltd", server: "DerivVU-Server", via: "deriv" },
  { company: "Exness Technologies Ltd", server: "Exness-MT5Real", via: "metaapi" },
  { company: "XM Global Limited", server: "XMGlobal-MT5", via: "metaapi" },
  { company: "FTMO S.R.O.", server: "FTMO-Server", via: "metaapi" },
  { company: "IC Markets (SC) Ltd", server: "ICMarketsSC-MT5", via: "metaapi" },
  { company: "Pepperstone Group Limited", server: "Pepperstone-MT5-Live01", via: "metaapi" },
  { company: "HF Markets (SV) Ltd", server: "HFMarketsSV-Live Server", via: "metaapi" },
  { company: "FBS Markets Inc.", server: "FBS-Real", via: "metaapi" },
];

/** Brokers whose company or server name contains the search text. */
export function findBrokers(query: string): BrokerEntry[] {
  const text = query.trim().toLowerCase();
  if (text === "") return [...BROKERS];
  return BROKERS.filter((broker) => `${broker.company} ${broker.server}`.toLowerCase().includes(text));
}
