/** Exchanges whose perpetual order books the spread page can read. */
export const SPREAD_EXCHANGES = ["binance", "bybit", "okx", "gate", "mexc", "bitget"] as const;

export type SpreadExchange = (typeof SPREAD_EXCHANGES)[number];

export function isSpreadExchange(value: string): value is SpreadExchange {
  return (SPREAD_EXCHANGES as readonly string[]).includes(value);
}
