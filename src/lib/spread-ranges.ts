/** Chart periods: candle length in minutes and how many candles to load. */
export const SPREAD_RANGES = {
  "1h": { minutes: 1, count: 60 },
  "6h": { minutes: 5, count: 72 },
  "24h": { minutes: 15, count: 96 },
} as const;

export type SpreadRange = keyof typeof SPREAD_RANGES;
