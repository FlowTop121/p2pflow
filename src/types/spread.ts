/** [price, size in coins] */
export type BookLevel = [number, number];

export type OrderBook = { bids: BookLevel[]; asks: BookLevel[] };

export type SpreadResponse = {
  long: OrderBook | null;
  short: OrderBook | null;
  errors: string[];
  funding: { nextPct: number | null; nextTsMs: number | null; dailyPct: number | null } | null;
  at: number;
};
