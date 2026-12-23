export type FuturesLeg = {
  exchange: string;
  price: number;
  url: string | null;
  fundingRatePct: number | null;
  fundingIntervalHours: number | null;
};

export type FuturesRow = {
  id: string;
  pair: string;
  long: FuturesLeg;
  short: FuturesLeg;
  spreadPct: number;
  entryUsd: number;
  profitUsd: number;
  profitPct: number;
  fundingNextPct: number | null;
  fundingNextTsMs: number | null;
  fundingDailyPct: number | null;
  lifetimeMs: number;
  /** Entry profit plus one day of funding at the current rates. */
  dayTotalPct: number | null;
  /** Hours until funding paid outweighs the entry profit. */
  fundingEatsHours: number | null;
  risks: string[];
};

export type FuturesResponse = {
  rows: FuturesRow[];
  updatedAt: string;
  error: string | null;
};
